import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid } from "./types";
import {
  getBrandContext,
  validateDependencies,
  writeSemanticMemory,
  writeEpisodicMemory,
  updateProceduralMemory,
  enqueueForApproval,
  notifyTelegram,
  scheduleFollowUp,
  getCampaignArtifacts,
  checkBudget,
  shouldAutoApprove,
} from "./shared";

// ═══════════════════════════════════════════════════
// CMO (Chief Marketing Officer) — Orchestrator Tools
// ═══════════════════════════════════════════════════

export const cmoTools = {
  // ─── Core Routing ───
  getBrandContext,
  validateDependencies,
  checkBudget,
  shouldAutoApprove,

  // ─── Campaign Artifacts ───
  getCampaignArtifacts,

  // ─── Memory ───
  writeSemanticMemory,
  writeEpisodicMemory,
  updateProceduralMemory,

  // ─── Approval & Notifications ───
  enqueueForApproval,
  notifyTelegram,
  scheduleFollowUp,

  // ─── CMO-Specific: Route Intent ───
  routeToPod: createTool({
    description: "Route a task to a specialist pod. Validates DAG dependencies first, then returns routing information. Use this after understanding user intent to delegate to the right pod.",
    inputSchema: z.object({
      podName: z.enum([
        "strategyBrain", "contentFactory", "complianceGuard", "imageStudio",
        "distribution", "seoEngine", "paidGrowth", "emailEngine",
        "salesMachine", "engagementHub", "analytics", "croLab", "growthRetention",
      ]).describe("The pod to route to"),
      task: z.string().describe("Task description for the target pod"),
      context: z.optional(z.string()).describe("Additional context to pass to the pod"),
    }),
    execute: async (_ctx, input) => {
      try {
        const { findMatchingPods, getPodEntry, getUpstreamProducers } = await import("../../lib/skillManifest");
        const entry = getPodEntry(input.podName);
        if (!entry) {
          return { success: false, error: `Unknown pod: ${input.podName}` };
        }
        const upstreamPods = getUpstreamProducers(input.podName);
        return {
          success: true,
          routed: true,
          podName: input.podName,
          category: entry.category,
          description: entry.description,
          upstreamRequired: entry.upstream,
          upstreamPods,
          task: input.task,
          context: input.context,
          message: upstreamPods.length > 0
            ? `Routing to ${input.podName}. Requires upstream artifacts from: ${upstreamPods.join(", ")}. Strategy must come first.`
            : `Routing to ${input.podName}. This pod can work with brand context directly.`,
        };
      } catch (error) {
        console.error(`[routeToPod] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          podName: input.podName,
        };
      }
    },
  }),

  // ─── CMO-Specific: Get Workspace Status ───
  getWorkspaceStatus: createTool({
    description: "Get an overview of workspace status including budget, memory stats, and recent activity.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
    }),
    execute: async (ctx, input) => {
      try {
        const [budget, memoryStats, pendingApprovals] = await Promise.all([
          ctx.runQuery(internal.autonomy.queries.checkBudget, { workspaceId: wid(input.workspaceId) }),
          ctx.runQuery(internal.memory.queries.getMemoryStats, { workspaceId: wid(input.workspaceId) }),
          ctx.runQuery(internal.approval.queries.getPending, { workspaceId: wid(input.workspaceId) }),
        ]);
        return { success: true, budget, memoryStats, pendingApprovals: pendingApprovals.length };
      } catch (error) {
        console.error(`[getWorkspaceStatus] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),
};