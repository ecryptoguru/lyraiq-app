import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid } from "./types";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  shouldAutoApprove,
  createContentDraft,
  enqueueForApproval,
} from "./shared";

// ═══════════════════════════════════════════════════
// PAID GROWTH — Acquisition & Ad Tools
// ═══════════════════════════════════════════════════

export const paidGrowthTools = {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  shouldAutoApprove,
  createContentDraft,
  enqueueForApproval,

  adCreator: createTool({
    description: "Create ad copy and creative brief. Produces ad content for Meta, Google, LinkedIn based on awareness level and avatar data.",
    inputSchema: z.object({
      workspaceId: z.string(),
      platform: z.enum(["meta", "google", "linkedin", "twitter"]),
      awarenessLevel: z.enum(["UNAWARE", "PROBLEM_AWARE", "SOLUTION_AWARE", "PRODUCT_AWARE", "MOST_AWARE"]),
      avatarDescription: z.string().describe("Target ICP/avatar"),
      offerDescription: z.string().describe("The offer or value proposition"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          platform: input.platform,
          awarenessLevel: input.awarenessLevel,
          adCopy: "Agent should generate headline, body, and CTA matching awareness level",
          creativeBrief: "Agent should specify visual direction, format, and A/B test variants",
          specs: {
            meta: { maxHeadline: 40, maxBody: 125, formats: ["image", "carousel", "video"] },
            google: { maxHeadline: 30, maxBody: 90, formats: ["search", "display", "performance_max"] },
            linkedin: { maxHeadline: 70, maxBody: 700, formats: ["single_image", "carousel", "video", "message"] },
            twitter: { maxHeadline: 70, maxBody: 280, formats: ["image", "video", "carousel"] },
          }[input.platform],
        };
      } catch (error) {
        console.error(`[adCreator] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  audienceBuilder: createTool({
    description: "Build target audience segments for ad platforms based on ICP and awareness level.",
    inputSchema: z.object({
      workspaceId: z.string(),
      icpDescription: z.string().describe("ICP description"),
      platform: z.enum(["meta", "google", "linkedin", "twitter"]),
      awarenessLevel: z.optional(z.string()),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          platform: input.platform,
          segments: "Agent should define 2-3 audience segments with demographics, interests, and behaviors",
          targeting: "Agent should specify platform-specific targeting criteria",
          exclusionCriteria: "Agent should define who to exclude (competitors, existing customers, etc.)",
          note: "Each segment should have a clear awareness match and estimated audience size.",
        };
      } catch (error) {
        console.error(`[audienceBuilder] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  adOptimizer: createTool({
    description: "Optimize ad performance with data-driven recommendations. Analyzes metrics and suggests improvements.",
    inputSchema: z.object({
      workspaceId: z.string(),
      campaignData: z.object({
        impressions: z.number(),
        clicks: z.number(),
        conversions: z.number(),
        spend: z.number(),
        cpc: z.number(),
        ctr: z.number(),
        roas: z.number().optional(),
      }).describe("Current campaign metrics"),
      campaignObjective: z.enum(["awareness", "traffic", "leads", "sales"]),
    }),
    execute: async (_ctx, input) => {
      try {
        const { impressions, clicks, conversions, spend } = input.campaignData;
        const ctr = clicks / impressions * 100;
        const cpc = spend / clicks;
        const cpa = conversions > 0 ? spend / conversions : Infinity;
        const roas = conversions > 0 ? (conversions * 100) / spend : 0;

        return {
          success: true,
          metrics: { ctr, cpc, cpa, roas },
          diagnosis: ctr < 1 ? "CTR below 1% — optimize headline/creative" : ctr < 2 ? "CTR moderate — test more variants" : "CTR strong — focus on conversion",
          recommendations: "Agent should provide 3-5 specific optimization actions",
        };
      } catch (error) {
        console.error(`[adOptimizer] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  scrollStopper: createTool({
    description: "Design attention-capturing hooks using the 3-second rule, pattern interrupt, and hook-first structure.",
    inputSchema: z.object({
      platform: z.enum(["meta", "google", "linkedin", "twitter"]),
      contentType: z.enum(["video", "image", "text"]),
      awarenessLevel: z.enum(["UNAWARE", "PROBLEM_AWARE", "SOLUTION_AWARE", "PRODUCT_AWARE", "MOST_AWARE"]),
      avatarPain: z.string().describe("Target avatar's primary pain point"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          platform: input.platform,
          contentType: input.contentType,
          awarenessLevel: input.awarenessLevel,
          patternInterrupt: "Agent should create a surprising or contrasting opening",
          hookTypes: ["curiosity gap", "bold claim", "contrarian statement", "vivid scenario", "question"],
          threeSecondRule: "Front-load the hook — the viewer decides in 3 seconds whether to keep watching",
          note: "Agent should generate 3-5 hook variants and a hook→story→CTA structure.",
        };
      } catch (error) {
        console.error(`[scrollStopper] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  conversionPathBuilder: createTool({
    description: "Map conversion funnels with specific paths. Reduces friction by matching funnel type to awareness level.",
    inputSchema: z.object({
      avatar: z.string().describe("ICP description"),
      offer: z.string().describe("Core offer"),
      funnelType: z.enum(["direct_call", "lead_magnet", "vsl", "webinar", "trial"]).describe("Funnel path type"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          funnelType: input.funnelType,
          steps: "Agent should map 4-7 steps from ad click to conversion",
          frictionPoints: "Agent should identify and eliminate friction at each step",
          awarenessMatch: {
            direct_call: "MOST_AWARE",
            lead_magnet: "SOLUTION_AWARE",
            vsl: "PROBLEM_AWARE → SOLUTION_AWARE",
            webinar: "SOLUTION_AWARE → PRODUCT_AWARE",
            trial: "PRODUCT_AWARE",
          }[input.funnelType],
          note: "Funnel must match awareness level. Wrong funnel for awareness stage = waste.",
        };
      } catch (error) {
        console.error(`[conversionPathBuilder] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};