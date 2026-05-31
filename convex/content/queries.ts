import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceView } from "../lib/auth";
import { validateInputLength } from "../lib/inputValidation";

// ═══ CONTENT DRAFTS ═══

export const getDrafts = query({
  args: {
    workspaceId: v.id("workspaces"),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    if (args.status) {
      return await ctx.db
        .query("contentDrafts")
        .withIndex("by_workspace_status", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("status", args.status as "draft" | "pending_review" | "approved" | "published" | "rejected" | "revision_needed")
        )
        .order("desc")
        .collect();
    }
    return await ctx.db
      .query("contentDrafts")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .order("desc")
      .collect();
  },
});

export const getDraft = query({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const draft = await ctx.db.get(args.draftId);
    if (!draft) return null;

    // Verify draft belongs to workspace
    if (draft.workspaceId !== args.workspaceId) {
      throw new Error("Draft does not belong to this workspace");
    }

    return draft;
  },
});

export const createDraft = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    platform: v.string(),
    contentType: v.string(),
    content: v.string(),
    metadata: v.optional(v.record(v.string(), v.any())),
    briefId: v.optional(v.id("briefs")),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    // Input validation
    validateInputLength(args, {
      content: 100000,
      podName: 100,
      platform: 50,
      contentType: 50,
    });

    // M4: Deduplication check — if a briefId + platform combination already
    // exists in a non-rejected state, return the existing draft ID instead
    // of creating a duplicate.
    if (args.briefId) {
      const existing = await ctx.db
        .query("contentDrafts")
        .withIndex("by_workspace_brief_platform", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("briefId", args.briefId).eq("platform", args.platform)
        )
        .filter((q) => q.neq(q.field("status"), "rejected"))
        .first();

      if (existing) {
        return existing._id;
      }
    }

    const now = Date.now();
    return await ctx.db.insert("contentDrafts", {
      workspaceId: args.workspaceId,
      briefId: args.briefId,
      podName: args.podName,
      platform: args.platform,
      contentType: args.contentType,
      content: args.content,
      metadata: args.metadata,
      status: "pending_review",
      qualityScore: undefined,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateDraftStatus = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    status: v.string(),
    qualityScore: v.optional(v.object({
      podSelfCheck: v.optional(v.number()),
      complianceScore: v.optional(v.number()),
      overall: v.optional(v.number()),
    })),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    const draft = await ctx.db.get(args.draftId);
    if (!draft) throw new Error("Draft not found");
    if (draft.workspaceId !== args.workspaceId) {
      throw new Error("Draft does not belong to this workspace");
    }

    const update: Record<string, unknown> = {
      status: args.status as "draft" | "pending_review" | "approved" | "published" | "rejected" | "revision_needed",
      updatedAt: Date.now(),
    };
    if (args.qualityScore) {
      update.qualityScore = args.qualityScore;
    }
    if (args.status === "published") {
      update.publishedAt = Date.now();
    }
    await ctx.db.patch(args.draftId, update);
  },
});

// ═══ BRIEFS ═══

export const getBriefs = query({
  args: { workspaceId: v.id("workspaces"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    return await ctx.db
      .query("briefs")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .order("desc")
      .take(args.limit ?? 100);
  },
});

export const getBrief = query({
  args: {
    workspaceId: v.id("workspaces"),
    briefId: v.id("briefs"),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const brief = await ctx.db.get(args.briefId);
    if (!brief) return null;
    if (brief.workspaceId !== args.workspaceId) {
      throw new Error("Brief does not belong to this workspace");
    }
    return brief;
  },
});

export const createBrief = mutation({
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
    await authorizeWorkspace(ctx, args.workspaceId);

    const now = Date.now();
    return await ctx.db.insert("briefs", {
      workspaceId: args.workspaceId,
      title: args.title,
      objective: args.objective,
      platforms: args.platforms,
      targetAudience: args.targetAudience ?? "",
      keyMessage: args.keyMessage ?? "",
      deadline: args.deadline,
      context: args.context ?? "",
      status: "draft",
      createdAt: now,
    });
  },
});

export const updateBriefStatus = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    briefId: v.id("briefs"),
    status: v.union(v.literal("draft"), v.literal("assigned"), v.literal("in_progress"), v.literal("completed")),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    const brief = await ctx.db.get(args.briefId);
    if (!brief) throw new Error("Brief not found");
    if (brief.workspaceId !== args.workspaceId) {
      throw new Error("Brief does not belong to this workspace");
    }

    await ctx.db.patch(args.briefId, { status: args.status });
  },
});

export const getDraftByBriefAndPlatform = query({
  args: {
    workspaceId: v.id("workspaces"),
    briefId: v.id("briefs"),
    platform: v.string(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);
    return await ctx.db
      .query("contentDrafts")
      .withIndex("by_workspace_brief_platform", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("briefId", args.briefId).eq("platform", args.platform)
      )
      .filter((q) => q.neq(q.field("status"), "rejected"))
      .first();
  },
});