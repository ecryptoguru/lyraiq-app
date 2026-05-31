import { internalQuery, internalMutation } from "../_generated/server";
import { v } from "convex/values";

export const getLimit = internalQuery({
  args: {
    workspaceId: v.id("workspaces"),
    action: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("rateLimits")
      .withIndex("by_workspace_action", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("action", args.action)
      )
      .first();
  },
});

export const createLimit = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    action: v.string(),
    lastRequestAt: v.number(),
    requestCount: v.number(),
    windowStart: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("rateLimits", {
      workspaceId: args.workspaceId,
      action: args.action,
      lastRequestAt: args.lastRequestAt,
      requestCount: args.requestCount,
      windowStart: args.windowStart,
    });
  },
});

export const updateLimit = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    action: v.string(),
    lastRequestAt: v.number(),
    requestCount: v.number(),
    windowStart: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("rateLimits")
      .withIndex("by_workspace_action", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("action", args.action)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        lastRequestAt: args.lastRequestAt,
        requestCount: args.requestCount,
        windowStart: args.windowStart,
      });
    }
  },
});
