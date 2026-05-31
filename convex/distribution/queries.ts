import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceView } from "../lib/auth";

// ═══ DISTRIBUTION — Scheduling, Publishing, Jitter ═══

const PLATFORM_CONSTRAINTS: Record<string, { maxLength: number; format: string; hashtagLimit: number }> = {
  x: { maxLength: 280, format: "text", hashtagLimit: 3 },
  linkedin: { maxLength: 3000, format: "long-form", hashtagLimit: 5 },
  instagram: { maxLength: 2200, format: "visual-first", hashtagLimit: 30 },
  facebook: { maxLength: 63206, format: "mixed", hashtagLimit: 5 },
  youtube: { maxLength: 5000, format: "video-description", hashtagLimit: 0 },
  email: { maxLength: 50000, format: "html", hashtagLimit: 0 },
  blog: { maxLength: 100000, format: "markdown", hashtagLimit: 0 },
};

export const getConstraints = query({
  args: { platform: v.string() },
  handler: async (_ctx, args) => {
    // Public read-only data, no auth needed
    return PLATFORM_CONSTRAINTS[args.platform] ?? { maxLength: 5000, format: "text", hashtagLimit: 5 };
  },
});

export const schedulePost = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    platform: v.string(),
    scheduledAt: v.number(),
    jitterMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    const jitter = args.jitterMinutes ?? Math.floor(Math.random() * 15) + 5;
    const actualScheduledAt = args.scheduledAt + (jitter * 60 * 1000);

    const post = await ctx.db.insert("scheduledPosts", {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      platform: args.platform,
      scheduledAt: actualScheduledAt,
      originalTime: args.scheduledAt,
      status: "scheduled",
      platformPostId: undefined,
      errorMessage: undefined,
      publishedAt: undefined,
      createdAt: Date.now(),
    });

    return post;
  },
});

export const publishNow = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    platform: v.string(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    // Verify draft belongs to workspace
    const draft = await ctx.db.get(args.draftId);
    if (!draft) throw new Error("Draft not found");
    if (draft.workspaceId !== args.workspaceId) {
      throw new Error("Draft does not belong to this workspace");
    }

    const postId = `mock_${args.platform}_${Date.now()}`;
    const post = await ctx.db.insert("publishedPosts", {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      platform: args.platform,
      platformPostId: postId,
      content: "",
      mediaUrls: undefined,
      engagementMetrics: undefined,
      publishedAt: Date.now(),
    });

    await ctx.db.patch(args.draftId, { status: "published", publishedAt: Date.now() });

    return post;
  },
});

export const getScheduledPosts = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    return await ctx.db
      .query("scheduledPosts")
      .withIndex("by_workspace_status", (q) => q.eq("workspaceId", args.workspaceId))
      .order("asc")
      .collect();
  },
});

export const reschedulePost = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    postId: v.id("scheduledPosts"),
    newScheduledAt: v.number(),
  },
  handler: async (ctx, args) => {
    const { workspace } = await authorizeWorkspace(ctx, args.workspaceId);

    const post = await ctx.db.get(args.postId);
    if (!post) throw new Error("Scheduled post not found");
    if (post.workspaceId !== args.workspaceId) {
      throw new Error("Post does not belong to this workspace");
    }

    await ctx.db.patch(args.postId, {
      scheduledAt: args.newScheduledAt,
    });

    return { success: true };
  },
});