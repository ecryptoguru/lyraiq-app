import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid } from "./types";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
} from "./shared";

// ═══════════════════════════════════════════════════
// ANALYTICS — Read-Only Metric Aggregation
// ═══════════════════════════════════════════════════

export const analyticsTools = {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,

  analytics: createTool({
    description: "Aggregate metrics across all pods. READ-ONLY — never writes or modifies data. Returns performance dashboards.",
    inputSchema: z.object({
      workspaceId: z.string(),
      dateRange: z.enum(["7d", "30d", "90d", "all"]).describe("Time window"),
      metrics: z.array(z.enum(["impressions", "clicks", "conversions", "spend", "roas", "ctr", "cpa", "cpc"])).optional().describe("Specific metrics to include"),
    }),
    execute: async (ctx, input) => {
      try {
        const traces = await ctx.runQuery(internal.observability.queries.getTraces, {
          workspaceId: wid(input.workspaceId),
          limit: 100,
        });

        const byPod: Record<string, { count: number; cost: number; tokens: number }> = {};
        let totalCost = 0;
        let totalTokens = 0;
        for (const trace of traces) {
          if (!byPod[trace.podName]) byPod[trace.podName] = { count: 0, cost: 0, tokens: 0 };
          byPod[trace.podName].count++;
          byPod[trace.podName].cost += trace.totalCost;
          byPod[trace.podName].tokens += trace.inputTokens + trace.outputTokens;
          totalCost += trace.totalCost;
          totalTokens += trace.inputTokens + trace.outputTokens;
        }

        return {
          success: true,
          totalTraces: traces.length,
          totalCost,
          totalTokens,
          byPod,
          dateRange: input.dateRange,
          note: "READ-ONLY. Real platform metrics (impressions, clicks) require platform API integration (Phase 5+).",
        };
      } catch (error) {
        console.error(`[analytics] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  costTracker: createTool({
    description: "Track LLM costs per pod, per model, per day. Returns detailed cost breakdown.",
    inputSchema: z.object({
      workspaceId: z.string(),
      groupBy: z.enum(["pod", "model", "day"]).describe("How to group costs"),
    }),
    execute: async (ctx, input) => {
      try {
        const costSummary = await ctx.runQuery(internal.observability.queries.getCostSummary, {
          workspaceId: wid(input.workspaceId),
        });

        return {
          success: true,
          totalTraces: costSummary.totalTraces,
          totalCost: costSummary.totalCost,
          totalTokens: costSummary.totalTokens,
          byPod: costSummary.byPod,
          groupBy: input.groupBy,
          budgetWarning: costSummary.totalCost > 0 ? "Track against daily budget limit" : "No spend recorded yet",
        };
      } catch (error) {
        console.error(`[costTracker] Error in getCostSummary:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  campaignDiagnosis: createTool({
    description: "5-layer diagnostic: Offer→Audience→Creative→Funnel→Sales. Takes campaign data, returns root cause + prioritized fixes.",
    inputSchema: z.object({
      campaignData: z.object({
        cpl: z.number().optional().describe("Cost per lead"),
        ctr: z.number().optional().describe("Click-through rate"),
        cpa: z.number().optional().describe("Cost per acquisition"),
        roas: z.number().optional().describe("Return on ad spend"),
        conversionRate: z.number().optional().describe("Landing page conversion rate"),
      }).describe("Campaign performance data"),
      campaignObjective: z.enum(["awareness", "leads", "sales", "retention"]),
    }),
    execute: async (_ctx, input) => {
      try {
        const layers = [
          { layer: "Offer", question: "Is the offer compelling for this audience?", diagnosis: "Agent should assess offer-audience fit" },
          { layer: "Audience", question: "Are we reaching the right people?", diagnosis: "Agent should assess targeting accuracy" },
          { layer: "Creative", question: "Is the creative stopping the scroll and delivering the message?", diagnosis: "Agent should assess CTR and creative quality" },
          { layer: "Funnel", question: "Is the path from click to conversion frictionless?", diagnosis: "Agent should assess conversion rate and funnel drop-off" },
          { layer: "Sales", question: "Is the close happening once people are in the funnel?", diagnosis: "Agent should assess bottom-of-funnel conversion" },
        ];

        const criticalMetrics: Record<string, string[]> = {
          awareness: ["impressions", "reach", "brand lift"],
          leads: ["CPL", "CTR", "conversion_rate"],
          sales: ["CPA", "ROAS", "conversion_rate"],
          retention: ["churn_rate", "LTV", "NPS"],
        };

        return {
          success: true,
          layers,
          objective: input.campaignObjective,
          criticalMetrics: criticalMetrics[input.campaignObjective],
          note: "Agent should provide root cause analysis and prioritized fix recommendations based on the provided data.",
        };
      } catch (error) {
        console.error(`[campaignDiagnosis] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};