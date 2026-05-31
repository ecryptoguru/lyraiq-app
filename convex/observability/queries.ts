import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspaceView, authorizeWorkspaceWrite } from "../lib/auth";

// ═══ AGENT TRACES — Observability ═══

export const getTraces = query({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const limit = args.limit ?? 50;

    if (args.podName) {
      return await ctx.db
        .query("agentTraces")
        .withIndex("by_workspace_pod", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("podName", args.podName!)
        )
        .order("desc")
        .take(limit);
    }

    return await ctx.db
      .query("agentTraces")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .order("desc")
      .take(limit);
  },
});

export const createTrace = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    model: v.string(),
    threadId: v.optional(v.string()),
    parentWorkflowId: v.optional(v.string()),
    inputTokens: v.number(),
    outputTokens: v.number(),
    totalCost: v.number(),
    latencyMs: v.number(),
    qualityScore: v.optional(v.object({
      podSelfCheck: v.number(),
      compliancePass: v.boolean(),
      complianceScore: v.number(),
      crossPodReview: v.optional(v.number()),
      humanRating: v.optional(v.number()),
      humanFeedbackCategory: v.optional(v.string()),
    })),
  },
  handler: async (ctx, args) => {
    // SECURITY FIX: Only workspace members can create traces
    await authorizeWorkspaceWrite(ctx, args.workspaceId);

    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace) throw new Error("Workspace not found");

    return await ctx.db.insert("agentTraces", {
      workspaceId: args.workspaceId,
      podName: args.podName,
      model: args.model,
      threadId: args.threadId,
      parentWorkflowId: args.parentWorkflowId,
      inputTokens: args.inputTokens,
      outputTokens: args.outputTokens,
      totalCost: args.totalCost,
      latencyMs: args.latencyMs,
      qualityScore: args.qualityScore,
      createdAt: Date.now(),
    });
  },
});

export const getCostSummary = query({
  args: { workspaceId: v.id("workspaces"), daysLookback: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    // CRITICAL FIX: Add time window to prevent OOM on high-volume workspaces
    const days = args.daysLookback ?? 30;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

    const traces = await ctx.db
      .query("agentTraces")
      .withIndex("by_workspace_created", (q) =>
        q.eq("workspaceId", args.workspaceId).gte("createdAt", cutoff)
      )
      .take(5000); // Hard ceiling to prevent memory exhaustion

    const byPod: Record<string, { count: number; cost: number; tokens: number }> = {};
    let totalCost = 0;
    let totalTokens = 0;

    for (const trace of traces) {
      if (!byPod[trace.podName]) {
        byPod[trace.podName] = { count: 0, cost: 0, tokens: 0 };
      }
      byPod[trace.podName].count++;
      byPod[trace.podName].cost += trace.totalCost;
      byPod[trace.podName].tokens += trace.inputTokens + trace.outputTokens;
      totalCost += trace.totalCost;
      totalTokens += trace.inputTokens + trace.outputTokens;
    }

    return {
      totalTraces: traces.length,
      totalCost,
      totalTokens,
      byPod,
    };
  },
});