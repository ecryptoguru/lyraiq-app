import { action } from "../_generated/server";
import { v } from "convex/values";
import { internal } from "../_generated/api";
import { checkRateLimit } from "../lib/rateLimit";
import { safeGenerateText } from "../lib/agentRunner";
import { getModelString } from "../lib/models";

// ═══ CHAT ACTION — Main entry point for agent interaction ═══
// Note: Actions in Convex run server-side and cannot use ctx.auth.getUserIdentity()
// in the same way queries/mutations do. Auth for actions is handled at the
// client level — the frontend must be authenticated to call these actions.
// Workspace authorization is still enforced via workspaceId verification
// in the underlying mutations called via ctx.runMutation.

export const chat = action({
  args: {
    message: v.string(),
    workspaceId: v.id("workspaces"),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // SECURITY FIX: Verify user is authenticated before processing
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Authentication required");

    // Rate limit check: 30 requests per minute per workspace
    const allowed = await checkRateLimit(ctx, args.workspaceId, "chat");
    if (!allowed) {
      throw new Error("Rate limit exceeded. Please wait a moment before sending another message.");
    }

    // Budget gate check: prevent LLM calls if budget is exhausted
    const budgetCheck = await ctx.runQuery(internal.lib.budgetGate.checkBudget, {
      workspaceId: args.workspaceId,
    });
    if (!budgetCheck.allowed) {
      throw new Error(budgetCheck.reason || "Budget limit reached. Please try again tomorrow or contact your admin.");
    }

    // Run the actual CMO Agent
    const cmoAgent = (await import("../agents/cmo")).default;
    const threadId = args.threadId || `thread_${Date.now()}`;
    
    const result = await safeGenerateText(ctx, cmoAgent, {
      workspaceId: args.workspaceId,
      prompt: args.message,
      podName: "cmo",
      threadId,
      model: getModelString("quality"),
    });

    // Extract any routed pods from tool calls
    const matchedPods: string[] = [];
    if (result.steps) {
      for (const step of result.steps) {
        if (step.toolCalls) {
          for (const tc of step.toolCalls) {
            if (tc.toolName === "routeToPod") {
              matchedPods.push(tc.args.podName);
            }
          }
        }
      }
    }

    // Fallback static routing if agent didn't call the routeToPod tool
    if (matchedPods.length === 0) {
      const { findMatchingPods } = await import("../lib/skillManifest");
      matchedPods.push(...findMatchingPods(args.message));
    }

    return {
      message: result.text,
      matchedPods,
      threadId,
      status: "routed",
    };
  },
});

// ═══ CREATE BRIEF — Start a new marketing campaign ═══
export const createBrief = action({
  args: {
    workspaceId: v.id("workspaces"),
    title: v.string(),
    objective: v.string(),
    platforms: v.array(v.string()),
    targetAudience: v.optional(v.string()),
    keyMessage: v.optional(v.string()),
    deadline: v.optional(v.number()),
    context: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Auth check is delegated to the underlying mutation
    const briefId = await ctx.runMutation(internal.content.queries.createBrief, {
      workspaceId: args.workspaceId,
      title: args.title,
      objective: args.objective,
      platforms: args.platforms,
      targetAudience: args.targetAudience,
      keyMessage: args.keyMessage,
      deadline: args.deadline,
      context: args.context,
    });

    return { briefId, status: "created" };
  },
});

// ═══ AGENT GENERATE — Run a pod with context ═══
export const generateWithPod = action({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    task: v.string(),
    briefId: v.optional(v.id("briefs")),
  },
  handler: async (ctx, args) => {
    const { getPodEntry } = await import("../lib/skillManifest");
    const podEntry = getPodEntry(args.podName);

    if (!podEntry) {
      return { error: `Unknown pod: ${args.podName}` };
    }

    // Auth check delegated to underlying mutation
    await ctx.runMutation(internal.memory.queries.logEpisode, {
      workspaceId: args.workspaceId,
      podName: args.podName,
      eventType: "agent_interaction",
      summary: `User requested: ${args.task}`,
      significance: 0.5,
    });

    return {
      podName: args.podName,
      category: podEntry.category,
      description: podEntry.description,
      upstreamRequired: podEntry.upstream,
      status: "routed",
      message: `Routing to ${args.podName}: ${podEntry.description}`,
    };
  },
});