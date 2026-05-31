/* eslint-disable @typescript-eslint/ban-ts-comment */
 
/* eslint-disable @typescript-eslint/no-unused-vars */
// @ts-nocheck
import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid } from "./types";
import {
  getBrandContext,
  getCampaignArtifacts,
  validateDependencies,
  writeSemanticMemory,
  writeEpisodicMemory,
  createCampaignArtifact,
} from "./shared";

// ═══════════════════════════════════════════════════
// STRATEGY BRAIN — Strategic Foundation Tools
// ═══════════════════════════════════════════════════

export const strategyBrainTools = {
  // ─── Shared Context ───
  getBrandContext,
  getCampaignArtifacts,
  validateDependencies,
  writeSemanticMemory,
  writeEpisodicMemory,
  createCampaignArtifact,

  // ─── Positioning Builder ───
  positioning: createTool({
    description: "Develop Geoffrey Moore-style positioning statement. Produces: target category, compelling need, key benefit, competitive alternative, primary differentiation.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      productName: z.string().describe("Product name"),
      category: z.string().describe("Market category (e.g. 'B2B SaaS analytics')"),
      targetCustomer: z.string().describe("Who has the compelling need"),
      compellingNeed: z.string().describe("The primary problem"),
      keyBenefit: z.string().describe("Primary benefit that addresses the need"),
      competitiveAlternative: z.string().describe("What customers do today instead"),
      primaryDifferentiation: z.string().describe("How you're fundamentally different"),
    }),
    execute: async (ctx, input) => {
      try {
        const positioning = {
          statement: `For ${input.targetCustomer} who ${input.compellingNeed}, ${input.productName} is a ${input.category} that ${input.keyBenefit}. Unlike ${input.competitiveAlternative}, we ${input.primaryDifferentiation}.`,
          components: {
            targetCustomer: input.targetCustomer,
            compellingNeed: input.compellingNeed,
            keyBenefit: input.keyBenefit,
            competitiveAlternative: input.competitiveAlternative,
            primaryDifferentiation: input.primaryDifferentiation,
          },
        };

        // Store as campaign artifact
        const artifactId = await ctx.runMutation(internal.campaignArtifacts.create.create, {
          workspaceId: wid(input.workspaceId),
          artifactType: "positioning",
          data: positioning,
          producedBy: "strategyBrain",
        });

        return { success: true, positioning, artifactId };
      } catch (error) {
        console.error(`[positioning] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  // ─── ICP Profiler (Avatar Extraction) ───
  icpProfiler: createTool({
    description: "Create a detailed ICP (Ideal Customer Profile) / Avatar with demographics, psychographics, pain points, desires, failed solutions, emotional drivers, and hidden motivations. Returns structured avatar data. The agent must call createCampaignArtifact separately to persist it.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      primaryICP: z.string().describe("Primary ideal customer description"),
      productName: z.string().describe("Product name for context"),
    }),
    execute: async (ctx, input) => {
      try {
        const brand = await ctx.runQuery(internal.brandContext.crud.get, {
          workspaceId: wid(input.workspaceId),
        });

        // Build scaffold from brand context where available; agent fills gaps via its LLM
        const avatar = {
          primaryICP: input.primaryICP,
          demographics: brand?.primaryICP ? `Use brand context: "${brand.primaryICP}"` : "Fill in based on product/market research",
          psychographics: "Fill in — values, beliefs, identity, aspirations",
          painPoints: brand?.objections?.map((o: { objection: string }) => o.objection) ?? [],
          desires: brand?.valueProps ?? [],
          failedSolutions: [],
          emotionalDrivers: [],
          hiddenMotivations: [],
          buyingLanguage: brand?.customerLanguage ?? [],
        };

        return {
          success: true,
          avatar,
          note: "Fill every field with specific, research-backed detail before calling createCampaignArtifact with artifactType='avatar'.",
        };
      } catch (error) {
        console.error(`[icpProfiler] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  // ─── Funnel Architect ───
  funnelArchitect: createTool({
    description: "Design funnel architecture with stages mapped to awareness levels. Returns funnel structure. The agent must call createCampaignArtifact separately to persist it.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      avatar: z.string().describe("ICP/avatar description"),
      offer: z.string().describe("Core offer description"),
      awarenessMap: z.optional(z.string()).describe("Awareness mapping if available"),
    }),
    execute: async (_ctx, input) => {
      try {
        const funnel = {
          avatar: input.avatar,
          offer: input.offer,
          stages: [
            { awareness: "UNAWARE", stage: "Attention", mechanism: "Problem-focused content", cta: "Read more" },
            { awareness: "PROBLEM_AWARE", stage: "Interest", mechanism: "Solution-hinting content", cta: "Get the guide" },
            { awareness: "SOLUTION_AWARE", stage: "Desire", mechanism: "Mechanism explanation + proof", cta: "See how it works" },
            { awareness: "PRODUCT_AWARE", stage: "Conviction", mechanism: "Objection handling + social proof", cta: "Start free trial" },
            { awareness: "MOST_AWARE", stage: "Action", mechanism: "Direct offer + urgency", cta: "Buy now" },
          ],
        };

        return {
          success: true,
          funnel,
          note: "Customize stages and CTAs based on the specific offer and audience before calling createCampaignArtifact with artifactType='funnel_path'.",
        };
      } catch (error) {
        console.error(`[funnelArchitect] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  // ─── Calendar Planner ───
  calendarPlanner: createTool({
    description: "Plan a content calendar with frequency, platforms, and content mix based on campaign objectives.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      objective: z.string().describe("Campaign objective (awareness, leads, sales, retention)"),
      platforms: z.array(z.string()).describe("Target platforms"),
      weeklyFrequency: z.number().describe("Posts per week across all platforms"),
      timeframe: z.string().describe("Timeframe (e.g. '4 weeks', '90 days')"),
    }),
    execute: async (_ctx, input) => {
      try {
        const contentMix = {
          awareness: { percentage: 40, types: ["educational", "storytelling", "thought leadership"] },
          engagement: { percentage: 30, types: ["questions", "polls", "interactive"] },
          conversion: { percentage: 20, types: ["case studies", "demos", "offers"] },
          retention: { percentage: 10, types: ["updates", "community", "appreciation"] },
        };

        const weeklyPlan = input.platforms.map((platform) => ({
          platform,
          postsPerWeek: Math.ceil(input.weeklyFrequency / input.platforms.length),
          contentMix: contentMix,
        }));

        return {
          success: true,
          objective: input.objective,
          timeframe: input.timeframe,
          totalWeeklyPosts: input.weeklyFrequency,
          weeklyPlan,
          contentMix,
          note: "Agent should expand with specific content ideas per platform per day.",
        };
      } catch (error) {
        console.error(`[calendarPlanner] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  // ─── Budget Allocator ───
  budgetAllocator: createTool({
    description: "Allocate budget across channels based on campaign objectives and platform performance data.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      totalBudget: z.number().describe("Total budget in USD"),
      objective: z.enum(["awareness", "leads", "sales", "retention"]).describe("Campaign objective"),
      platforms: z.array(z.object({
        name: z.string(),
        suggestedPercentage: z.optional(z.number()),
      })).describe("Platforms to allocate across"),
    }),
    execute: async (_ctx, input) => {
      try {
        const defaultSplit: Record<string, number> = {
          awareness: { linkedin: 30, meta: 25, google: 20, x: 15, content: 10 },
          leads: { linkedin: 35, google: 25, meta: 20, content: 15, email: 5 },
          sales: { google: 30, linkedin: 25, meta: 20, email: 15, retargeting: 10 },
          retention: { email: 35, linkedin: 20, content: 25, community: 20 },
        }[input.objective] ?? { linkedin: 30, google: 25, meta: 20, content: 15, other: 10 };

        const allocations = input.platforms.map((p) => ({
          platform: p.name,
          percentage: p.suggestedPercentage ?? (defaultSplit[p.name] ?? Math.floor(100 / input.platforms.length)),
          budget: 0,
        }));

        // Normalize to total 100%
        const totalPct = allocations.reduce((sum, a) => sum + a.percentage, 0);
        const normalized = allocations.map((a) => ({
          ...a,
          percentage: Math.round((a.percentage / totalPct) * 100),
          budget: Math.round((a.percentage / totalPct) * input.totalBudget * 100) / 100,
        }));

        return { success: true, objective: input.objective, totalBudget: input.totalBudget, allocations: normalized };
      } catch (error) {
        console.error(`[budgetAllocator] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  // ─── Mechanism Builder ───
  mechanismBuilder: createTool({
    description: "Create a 'Failed Method vs New Mechanism' positioning. Outputs: failedMethod, newMechanism, mechanismName, whyItWorks. The agent must call createCampaignArtifact separately to persist it.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      productContext: z.string().describe("Product/service description"),
      competitorLandscape: z.optional(z.string()).describe("What competitors are doing"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          template: {
            productContext: input.productContext,
            failedMethod: "",
            newMechanism: "",
            mechanismName: "",
            whyItWorks: "",
          },
          note: "Fill all fields with specific, evidence-based detail before calling createCampaignArtifact with artifactType='mechanism'.",
        };
      } catch (error) {
        console.error(`[mechanismBuilder] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  // ─── Dominant Desire Extractor ───
  dominantDesireExtractor: createTool({
    description: "Extract the single dominant emotional desire driving purchase. Returns desire hierarchy with primary and secondary desires.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      avatarData: z.string().describe("ICP/avatar data or description"),
      productPositioning: z.string().describe("Product positioning statement"),
    }),
    execute: async (_ctx, _input) => {
      try {
        const desires = {
          primary: "",
          secondary: [] as string[],
          desireHierarchy: [
            { level: "Surface", description: "What they say they want (feature-level)" },
            { level: "Functional", description: "What they actually need it to do (outcome-level)" },
            { level: "Emotional", description: "How they want to feel (transformation-level)" },
            { level: "Identity", description: "Who they want to become (self-actualization)" },
          ],
          messagingImplication: "",
        };

        return { success: true, ...desires, note: "Fill primary desire, secondary desires, and messaging implication with specific insight before persisting." };
      } catch (error) {
        console.error(`[dominantDesireExtractor] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};