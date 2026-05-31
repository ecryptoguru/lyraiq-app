import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceAdmin, authorizeWorkspaceView, getAuthenticatedUserId } from "../lib/auth";

// ═══ WORKSPACE QUERIES ═══

export const getCurrentWorkspace = query({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    // This endpoint takes userId as arg — verify it matches the authenticated user
    const authUserId = await getAuthenticatedUserId(ctx);
    if (args.userId !== authUserId) {
      throw new Error("Access denied: userId does not match authenticated user");
    }

    const member = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .first();

    if (!member) return null;

    const workspace = await ctx.db.get(member.workspaceId);
    return workspace;
  },
});

export const getWorkspaceByOwner = query({
  args: { ownerId: v.string() },
  handler: async (ctx, args) => {
    // Verify the requesting user matches the ownerId
    const authUserId = await getAuthenticatedUserId(ctx);
    if (args.ownerId !== authUserId) {
      throw new Error("Access denied: can only query your own workspace");
    }

    return await ctx.db
      .query("workspaces")
      .withIndex("by_owner", (q) => q.eq("ownerId", args.ownerId))
      .first();
  },
});

export const getWorkspaceStats = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const { workspace } = await authorizeWorkspaceView(ctx, args.workspaceId);

    // Count pending drafts using index
    const pendingDrafts = (await ctx.db
      .query("contentDrafts")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "pending_review")
      )
      .collect()).length;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const publishedToday = (await ctx.db
      .query("contentDrafts")
      .withIndex("by_workspace_status_created", (q) =>
        q.eq("workspaceId", args.workspaceId)
          .eq("status", "published")
          .gte("createdAt", today.getTime())
      )
      .collect()).length;

    // Get memory stats
    const lessons = await ctx.db
      .query("memoryProcedural")
      .withIndex("by_workspace_pod", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();

    return {
      workspace,
      pendingDrafts,
      publishedToday,
      totalLessons: lessons.length,
      budgetUsed: workspace.budgetUsedToday,
      budgetLimit: workspace.dailyBudgetUsd,
    };
  },
});

// ═══ WORKSPACE MUTATIONS ═══

export const updateWorkspace = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    autonomyLevel: v.optional(v.string()),
    dailyBudgetUsd: v.optional(v.number()),
    activeHoursStart: v.optional(v.number()),
    activeHoursEnd: v.optional(v.number()),
    timezone: v.optional(v.string()),
    telegramChatId: v.optional(v.string()),
    name: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { workspace } = await authorizeWorkspaceAdmin(ctx, args.workspaceId);
    const workspaceId = workspace._id;

    const workspaceRecord = await ctx.db.get(workspaceId);
    if (!workspaceRecord) throw new Error("Workspace not found");

    const cleanedUpdates: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(args)) {
      if (key !== "workspaceId" && value !== undefined) {
        cleanedUpdates[key] = value;
      }
    }

    if (Object.keys(cleanedUpdates).length === 0) {
      throw new Error("No fields to update");
    }

    await ctx.db.patch(workspaceId, cleanedUpdates);
    return { success: true };
  },
});