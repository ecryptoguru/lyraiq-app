import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  createContentDraft,
} from "./shared";

// ═══════════════════════════════════════════════════
// EMAIL ENGINE — Sequence & Campaign Tools
// ═══════════════════════════════════════════════════

export const emailEngineTools = {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  createContentDraft,

  emailSequence: createTool({
    description: "Design and write an email sequence (nurture, onboarding, drip, re-engagement). Produces subject lines, body, CTAs mapped to awareness levels.",
    inputSchema: z.object({
      workspaceId: z.string(),
      sequenceType: z.enum(["nurture", "onboarding", "drip", "re_engagement", "cold_outreach", "abandoned_cart"]),
      avatarDescription: z.string().describe("Target ICP description"),
      offerDescription: z.string().describe("What we're offering"),
      emailCount: z.number().min(1).max(14).describe("Number of emails in sequence"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          sequenceType: input.sequenceType,
          emailCount: input.emailCount,
          structure: "Agent should create subject lines, preview text, body copy, and CTAs for each email",
          awarenessMapping: {
            nurture: "UNAWARE → PROBLEM_AWARE",
            onboarding: "PRODUCT_AWARE → MOST_AWARE",
            drip: "SOLUTION_AWARE → PRODUCT_AWARE",
            re_engagement: "PRODUCT_AWARE (churned interest)",
            cold_outreach: "PROBLEM_AWARE → SOLUTION_AWARE",
            abandoned_cart: "PRODUCT_AWARE → MOST_AWARE",
          }[input.sequenceType],
          complianceNotes: ["Include unsubscribe link", "Physical mailing address", "CAN-SPAM compliance", "GDPR opt-in if EU audience"],
        };
      } catch (error) {
        console.error(`[emailSequence] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  abTesting: createTool({
    description: "Create A/B test variants for email content. Produces variant pairs with key differences marked.",
    inputSchema: z.object({
      emailContent: z.string().describe("Original email content"),
      testElement: z.enum(["subject_line", "body_copy", "cta", "send_time", "from_name"]).describe("Element to test"),
      variantCount: z.number().min(2).max(4).describe("Number of variants (including control)").default(2),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          testElement: input.testElement,
          variants: "Agent should generate distinct variants with clear hypotheses",
          requiredSampleSize: "Agent should calculate based on expected lift and statistical significance (95% confidence)",
          duration: "Recommended: minimum 7 days, or until statistical significance reached",
        };
      } catch (error) {
        console.error(`[abTesting] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  listCleaner: createTool({
    description: "Analyze and validate email list quality. Identifies invalid, inactive, and risky addresses.",
    inputSchema: z.object({
      workspaceId: z.string(),
      listStats: z.object({
        totalContacts: z.number(),
        bounced: z.number().optional(),
        unsubscribed: z.number().optional(),
        inactive: z.number().optional(),
        lastCleanDate: z.string().optional(),
      }).describe("Current list statistics"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          healthScore: input.listStats.totalContacts > 0
            ? Math.round(((1 - (input.listStats.bounced ?? 0) / input.listStats.totalContacts) * (1 - (input.listStats.unsubscribed ?? 0) / input.listStats.totalContacts)) * 100)
            : 0,
          recommendations: [
            "Remove hard bounces (>3 attempts)",
            "Sunset inactive subscribers (no opens in 180 days)",
            "Re-confirm unengaged subscribers (no clicks in 90 days)",
            "Validate syntax and domain on import",
          ],
          note: "Agent should generate specific list cleaning recommendations based on these stats.",
        };
      } catch (error) {
        console.error(`[listCleaner] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  personalizationEngine: createTool({
    description: "Personalize email content per recipient using ICP attributes and behavioral data.",
    inputSchema: z.object({
      emailTemplate: z.string().describe("Email template with {{merge_fields}}"),
      recipientData: z.object({
        name: z.string().optional(),
        company: z.string().optional(),
        industry: z.string().optional(),
        lastAction: z.string().optional(),
        awarenessLevel: z.string().optional(),
      }).describe("Recipient attributes"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          personalized: "Agent should generate a personalized version of the template using recipient data",
          mergeFields: ["{{name}}", "{{company}}", "{{industry}}", "{{last_action}}", "{{pain_point}}", "{{mechanism}}"],
          awarenessAdaptation: {
            UNAWARE: "Lead with problem, no product mention",
            PROBLEM_AWARE: "Agitate problem, hint at solution",
            SOLUTION_AWARE: "Present mechanism, differentiate",
            PRODUCT_AWARE: "Overcome objections, strengthen proof",
            MOST_AWARE: "Direct offer, urgency, clear CTA",
          }[input.recipientData.awarenessLevel ?? "SOLUTION_AWARE"],
        };
      } catch (error) {
        console.error(`[personalizationEngine] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};