import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid } from "./types";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  createComplianceCheck,
} from "./shared";

// ═══════════════════════════════════════════════════
// COMPLIANCE GUARD — Quality Gate Tools
// ═══════════════════════════════════════════════════

export const complianceGuardTools = {
  // ─── Shared Context ───
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,

  // ─── Compliance ───
  createComplianceCheck,

  // ─── Compliance Engine ───
  complianceEngine: createTool({
    description: "Run a compliance check against all active compliance templates (SEBI, SEC, GDPR, DPDP, CCPA, FTC). Returns regulatory violations found.",
    inputSchema: z.object({
      content: z.string().describe("Content text to check"),
      workspaceId: z.string().describe("Workspace ID"),
      platform: z.string().describe("Target platform for platform-specific rules"),
    }),
    execute: async (ctx, input) => {
      try {
        const templates = await ctx.runQuery(internal.compliance.queries.getTemplates, {
          workspaceId: wid(input.workspaceId),
        });
        let defaultTemplates: { _id: string; name: string; rules: string[] }[];
        try {
          defaultTemplates = await ctx.runQuery(internal.compliance.queries.getDefaultTemplates, {});
        } catch (defaultError) {
          console.error(`[complianceEngine] Error loading default templates:`, defaultError);
          defaultTemplates = [];
        }

        // Prohibited patterns per regulation
        const patterns: Record<string, string[]> = {
          SEBI: ["guaranteed returns", "assured returns", "risk-free", "100% safe", "no risk", "sure profit", "double your money", "get rich quick"],
          SEC: ["guaranteed", "risk-free", "assure returns", "can't lose", "always profitable", "100% returns"],
          GDPR: ["we will sell your data", "tracking without consent", "no opt-out"],
          DPDP: ["we share data freely", "no data rights", "permanently store"],
          CCPA: ["we sell your personal information", "no opt-out available", "tracking is mandatory"],
          FTC: ["cure", "miracle", "secret formula", "fda approved (when not)", "clinical results (without study)"],
        };

        const findings: Array<{ regulation: string; violations: string[] }> = [];
        const activeTemplates = templates.length > 0 ? templates : defaultTemplates;

        for (const template of activeTemplates) {
          const templatePatterns = patterns[template.name] ?? [];
          const violations = templatePatterns.filter((p) => input.content.toLowerCase().includes(p.toLowerCase()));
          if (violations.length > 0) {
            findings.push({ regulation: template.name, violations });
          }
        }

        return {
          success: true,
          totalTemplates: activeTemplates.length,
          findings,
          hasViolations: findings.some((f) => f.violations.length > 0),
          note: "Agent should assess severity and provide a verdict (APPROVE/FLAG/BLOCK).",
        };
      } catch (error) {
        console.error(`[complianceEngine] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  // ─── Brand Voice Guardian ───
  brandVoiceGuardian: createTool({
    description: "Score content against brand voice DOs and DON'Ts. Returns a 0-1 alignment score and specific flags.",
    inputSchema: z.object({
      content: z.string().describe("Content to check"),
      workspaceId: z.string().describe("Workspace ID"),
    }),
    execute: async (ctx, input) => {
      try {
        const brand = await ctx.runQuery(internal.brandContext.crud.get, {
          workspaceId: wid(input.workspaceId),
        });
        if (!brand) {
          return { success: true, score: 0, flags: ["No brand context found. Create brand context first."], suggestion: "Cannot verify voice without brand context." };
        }

        const flags: string[] = [];
        const contentLower = input.content.toLowerCase();

        // Check voice DON'Ts
        const voiceDoNots: string[] = brand.voiceDoNots ?? [];
        for (const dont of voiceDoNots) {
          if (contentLower.includes(dont.toLowerCase())) {
            flags.push(`Voice violation: "${dont}" found in content (from Brand Brain DON'T list)`);
          }
        }

        // Check for generic marketing language patterns
        const genericPatterns = ["synergy", "leverage", "innovative", "disrupt", "world-class", "best-in-class", "cutting-edge", "next-generation", "paradigm shift"];
        for (const pattern of genericPatterns) {
          if (contentLower.includes(pattern)) {
            flags.push(`Generic marketing language detected: "${pattern}"`);
          }
        }

        const score = Math.max(0, 1 - (flags.length * 0.15));
        return {
          success: true,
          score: Math.round(score * 100) / 100,
          flags,
          brandVoice: brand.brandVoice,
          voiceDoNots,
          suggestion: flags.length > 0 ? `Address ${flags.length} flags to improve brand alignment.` : "Content aligns with brand voice.",
        };
      } catch (error) {
        console.error(`[brandVoiceGuardian] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  // ─── Hallucination Checker ───
  hallucinationChecker: createTool({
    description: "Check if claims in content can be verified against brand context and knowledgebase. Flags unverified claims.",
    inputSchema: z.object({
      content: z.string().describe("Content to check for claims"),
      workspaceId: z.string().describe("Workspace ID"),
    }),
    execute: async (ctx, input) => {
      try {
        const brand = await ctx.runQuery(internal.brandContext.crud.get, {
          workspaceId: wid(input.workspaceId),
        });
        if (!brand) {
          return { success: true, verified: false, unverifiedClaims: [], note: "No brand context to verify against." };
        }

        // Extract claim-like patterns
        const claimPatterns = [
          /(\d+%)\s+(?:increase|improvement|growth|reduction|faster)/gi,
          /(?:we|our|our platform|our product)\s+(?:help|enable|allow|provide|deliver|ensure)\s+\w+/gi,
          /(?:guaranteed|proven|certified|verified|backed)\s+\w+/gi,
          /(?:number one|#1|leading|top|best|largest)\s+\w+/gi,
        ];

        const proofPoints: string[] = brand.proofPoints?.map((p) => p.description) ?? [];
        const unverifiedClaims: string[] = [];

        for (const pattern of claimPatterns) {
          const matches = input.content.match(pattern);
          if (matches) {
            for (const match of matches) {
              const hasProof = proofPoints.some((p) => match.toLowerCase().includes(p.toLowerCase().split(" ").slice(0, 3).join(" ")));
              if (!hasProof) {
                unverifiedClaims.push(match);
              }
            }
          }
        }

        return {
          success: true,
          unverifiedClaims: Array.from(new Set(unverifiedClaims)),
          availableProofPoints: proofPoints,
          suggestion: unverifiedClaims.length > 0
            ? `${unverifiedClaims.length} unverified claims found. Add proof points to Brand Brain or remove claims.`
            : "All detectable claims appear to be supported by Brand Brain data.",
        };
      } catch (error) {
        console.error(`[hallucinationChecker] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  // ─── Claim Verifier ───
  claimVerifier: createTool({
    description: "Verify specific claims against provided sources/evidence. Returns per-claim verification status.",
    inputSchema: z.object({
      claims: z.array(z.string()).describe("List of specific claims to verify"),
      sources: z.array(z.string()).describe("Available source texts or proof points to check against"),
    }),
    execute: async (_ctx, input) => {
      try {
        const results = input.claims.map((claim) => {
          const matchCount = input.sources.filter((s) =>
            claim.toLowerCase().split(" ").filter((w) => w.length > 3).some((w) => s.toLowerCase().includes(w))
          ).length;

          return {
            claim,
            verified: matchCount > 0,
            supportingSources: matchCount,
            confidence: matchCount > 2 ? "high" : matchCount > 0 ? "medium" : "none",
          };
        });

        return {
          success: true,
          results,
          totalClaims: results.length,
          verified: results.filter((r) => r.verified).length,
          unverified: results.filter((r) => !r.verified).length,
        };
      } catch (error) {
        console.error(`[claimVerifier] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
  }),

  // ─── Generic Language Killer ───
  genericLanguageKiller: createTool({
    description: "Detect AI-typical phrasing patterns. Returns list of generic patterns found with suggested replacements.",
    inputSchema: z.object({
      content: z.string().describe("Content text to check for generic AI patterns"),
    }),
    execute: async (_ctx, input) => {
      try {
        const genericPatterns: Record<string, string> = {
          "in today's rapidly evolving": "be more specific about the change",
          "game-changer": "describe what actually changes",
          "leverage": "use a more specific verb",
          "synergy": "describe the actual collaboration",
          "innovative": "describe what makes it new",
          "cutting-edge": "specify the advancement",
          "best-in-class": "show the data that proves it",
          "world-class": "show the data that proves it",
          "next-generation": "describe what changed",
          "paradigm shift": "describe the actual transition",
          "disrupt": "describe how it changes the market",
          "seamlessly": "describe the actual experience",
          "revolutionize": "describe the actual change",
          "unleash": "use a more specific verb",
          "empower": "describe the actual capability",
          "transform": "describe the specific before/after",
          "harness": "use a more specific verb",
          "streamline": "describe the actual simplification",
          "optimize": "describe the actual improvement",
          "supercharge": "describe the actual boost",
          "dive deep": "be more direct about what you're examining",
          "at the end of the day": "remove filler, state the conclusion",
          "on the other hand": "use a more specific contrast",
          "it's worth noting": "just make the point directly",
          "needless to say": "remove — if needless, don't say it",
          "in this space": "name the specific domain",
          "robust": "describe what makes it strong",
          "comprehensive": "list what's included",
          "end-to-end": "describe the full journey",
        };

        const contentLower = input.content.toLowerCase();
        const found: Array<{ pattern: string; suggestion: string; count: number }> = [];

        // SECURITY: Input is user-controlled from brand context; limit length to mitigate ReDoS
        const contentToCheck = input.content.slice(0, 10_000);
        for (const [pattern, suggestion] of Object.entries(genericPatterns)) {
          const regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
          const matches = contentToCheck.match(regex);
          if (matches && matches.length > 0) {
            found.push({ pattern, suggestion, count: matches.length });
          }
        }

        return {
          success: true,
          genericPatternsFound: found.length,
          patterns: found,
          cleanScore: Math.max(0, Math.round((1 - found.length * 0.05) * 100) / 100),
          note: "Each generic pattern reduces authenticity. Replace with specific, concrete language.",
        };
      } catch (error) {
        console.error(`[genericLanguageKiller] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
  }),
};