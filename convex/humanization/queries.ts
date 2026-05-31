/**
 * ═══ HUMANIZATION — Queries & Mutations ═══
 *
 * Database operations for the humanization state.
 * All mutations use authorizeWorkspace for security.
 */

import { query, mutation, internalMutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceView } from "../lib/auth";
import { validateInputLength } from "../lib/inputValidation";

// ═══ QUERIES ═══

/**
 * Get humanization state for a specific workspace + platform.
 */
export const getHumanizationState = query({
  args: {
    workspaceId: v.id("workspaces"),
    platform: v.string(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const state = await ctx.db
      .query("humanizationState")
      .withIndex("by_workspace_platform", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("platform", args.platform)
      )
      .first();

    return state;
  },
});

/**
 * Get humanization states for all platforms in a workspace.
 */
export const getAllStates = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    return await ctx.db
      .query("humanizationState")
      .withIndex("by_workspace_platform", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();
  },
});

// ═══ MUTATIONS ═══

/**
 * Record which hook type was just used. Called by the distribution
 * engine after selecting a hook type, so state tracks rotation.
 */
export const updateHookType = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    platform: v.string(),
    hookType: v.string(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    validateInputLength(args, { platform: 50, hookType: 50 });

    const state = await ctx.db
      .query("humanizationState")
      .withIndex("by_workspace_platform", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("platform", args.platform)
      )
      .first();

    if (state) {
      await ctx.db.patch(state._id, {
        lastHookType: args.hookType,
      });
    } else {
      // Create state if it doesn't exist yet
      await ctx.db.insert("humanizationState", {
        workspaceId: args.workspaceId,
        platform: args.platform,
        postsToday: 0,
        repliesToday: 0,
        followsToday: 0,
        lastPostTime: undefined,
        lastHookType: args.hookType,
        recentHashtags: undefined,
        lastResetAt: Date.now(),
      });
    }

    return { success: true, hookType: args.hookType };
  },
});

/**
 * Increment daily counters and update lastPostTime after publishing.
 * Called by the distribution engine when a post is published.
 */
export const recordPostActivity = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    platform: v.string(),
    activityType: v.union(v.literal("post"), v.literal("reply"), v.literal("follow")),
    hookType: v.optional(v.string()),
    hashtags: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    validateInputLength(args, { platform: 50 });

    const state = await ctx.db
      .query("humanizationState")
      .withIndex("by_workspace_platform", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("platform", args.platform)
      )
      .first();

    const now = Date.now();

    if (state) {
      const updates: Record<string, unknown> = {
        lastPostTime: now,
      };

      if (args.activityType === "post") {
        updates.postsToday = state.postsToday + 1;
        updates.lastHookType = args.hookType ?? state.lastHookType;
      } else if (args.activityType === "reply") {
        updates.repliesToday = state.repliesToday + 1;
      } else if (args.activityType === "follow") {
        updates.followsToday = state.followsToday + 1;
      }

      // Update recent hashtags (keep last 10)
      if (args.hashtags && args.hashtags.length > 0) {
        const existing = state.recentHashtags ?? [];
        const updated = [...existing, ...args.hashtags].slice(-10);
        updates.recentHashtags = updated;
      }

      await ctx.db.patch(state._id, updates);
    } else {
      // Create state if it doesn't exist yet
      const doc: Record<string, unknown> = {
        workspaceId: args.workspaceId,
        platform: args.platform,
        postsToday: args.activityType === "post" ? 1 : 0,
        repliesToday: args.activityType === "reply" ? 1 : 0,
        followsToday: args.activityType === "follow" ? 1 : 0,
        lastPostTime: now,
        lastHookType: args.hookType ?? undefined,
        recentHashtags: args.hashtags ?? undefined,
        lastResetAt: now,
      };
      await ctx.db.insert("humanizationState", doc);
    }

    return { success: true, recorded: args.activityType };
  },
});

/**
 * Reset daily humanization counters for a specific platform.
 * Called by the daily cron job at midnight UTC.
 */
export const resetHumanizationCounts = internalMutation({
  args: {
    workspaceId: v.optional(v.id("workspaces")),
    platform: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // For cron calls (no workspaceId), reset ALL states
    if (!args.workspaceId) {
      const allStates = await ctx.db.query("humanizationState").collect();
      for (const state of allStates) {
        await ctx.db.patch(state._id, {
          postsToday: 0,
          repliesToday: 0,
          followsToday: 0,
          lastResetAt: Date.now(),
        });
      }
      return { success: true, resetCount: allStates.length };
    }

    // For specific workspace+platform, authorize and reset
    await authorizeWorkspace(ctx, args.workspaceId);

    if (args.platform) {
      const state = await ctx.db
        .query("humanizationState")
        .withIndex("by_workspace_platform", (q) =>
          q.eq("workspaceId", args.workspaceId!).eq("platform", args.platform!)
        )
        .first();

      if (state) {
        await ctx.db.patch(state._id, {
          postsToday: 0,
          repliesToday: 0,
          followsToday: 0,
          lastResetAt: Date.now(),
        });
      }
      return { success: true, resetCount: state ? 1 : 0 };
    }

    // Reset all platforms for this workspace
    const states = await ctx.db
      .query("humanizationState")
      .withIndex("by_workspace_platform", (q) =>
        q.eq("workspaceId", args.workspaceId!)
      )
      .collect();

    for (const state of states) {
      await ctx.db.patch(state._id, {
        postsToday: 0,
        repliesToday: 0,
        followsToday: 0,
        lastResetAt: Date.now(),
      });
    }

    return { success: true, resetCount: states.length };
  },
});