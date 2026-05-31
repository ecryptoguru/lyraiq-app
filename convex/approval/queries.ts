import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceView } from "../lib/auth";
import { validateInputLength } from "../lib/inputValidation";

// ═══ APPROVAL QUEUE ═══

export const getPending = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    return await ctx.db
      .query("approvalQueue")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "pending")
      )
      .order("asc")
      .collect();
  },
});

export const getAllByWorkspace = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    return await ctx.db
      .query("approvalQueue")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .order("desc")
      .collect();
  },
});

// ═══ APPROVAL STATS ═══

export const getApprovalStats = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const now = Date.now();
    const startOfDay = now - (now % (24 * 60 * 60 * 1000));

    // Use status index for each query instead of loading everything
    const pending = await ctx.db
      .query("approvalQueue")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "pending")
      )
      .collect();

    const approvedToday = await ctx.db
      .query("approvalQueue")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "approved")
      )
      .filter((q) => q.gte(q.field("resolvedAt"), startOfDay))
      .collect();

    const rejectedToday = await ctx.db
      .query("approvalQueue")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "rejected")
      )
      .filter((q) => q.gte(q.field("resolvedAt"), startOfDay))
      .collect();

    // Compute average review time from a bounded sample of resolved items
    const resolvedItems = await ctx.db
      .query("approvalQueue")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "approved")
      )
      .take(100);

    const rejectedResolved = await ctx.db
      .query("approvalQueue")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "rejected")
      )
      .take(100);

    const allResolved = [...resolvedItems, ...rejectedResolved].filter(
      (item) => item.resolvedAt !== undefined
    );

    let avgReviewTimeMs = 0;
    if (allResolved.length > 0) {
      const totalMs = allResolved.reduce((acc, item) => {
        return acc + ((item.resolvedAt ?? 0) - item.createdAt);
      }, 0);
      avgReviewTimeMs = totalMs / allResolved.length;
    }

    return {
      pendingCount: pending.length,
      approvedToday: approvedToday.length,
      rejectedToday: rejectedToday.length,
      avgReviewTimeMs,
    };
  },
});

export const enqueue = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    podName: v.string(),
    platform: v.string(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    // P1-18: Input validation
    validateInputLength(args, {
      podName: 100,
      platform: 50,
    });

    // P1-26: Deduplication — avoid duplicate pending approvals for same draft
    const existing = await ctx.db
      .query("approvalQueue")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "pending")
      )
      .filter((q) => q.eq(q.field("draftId"), args.draftId))
      .first();

    if (existing) return existing._id;

    return await ctx.db.insert("approvalQueue", {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      podName: args.podName,
      platform: args.platform,
      status: "pending",
      createdAt: Date.now(),
    });
  },
});

export const approve = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    queueId: v.id("approvalQueue"),
    feedbackText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await authorizeWorkspace(ctx, args.workspaceId);
    if (auth.role === "viewer") {
      throw new Error("Viewers cannot approve content");
    }

    const item = await ctx.db.get(args.queueId);
    if (!item) throw new Error("Queue item not found");

    // Verify the queue item belongs to this workspace
    if (item.workspaceId !== args.workspaceId) {
      throw new Error("Queue item does not belong to this workspace");
    }

    await ctx.db.patch(args.queueId, {
      status: "approved",
      verdict: "approved",
      feedbackText: args.feedbackText,
      resolvedAt: Date.now(),
      reviewer: auth.userId,
    });

    // Also update the draft status
    await ctx.db.patch(item.draftId, {
      status: "approved",
      updatedAt: Date.now(),
    });
  },
});

export const reject = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    queueId: v.id("approvalQueue"),
    feedbackText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await authorizeWorkspace(ctx, args.workspaceId);
    if (auth.role === "viewer") {
      throw new Error("Viewers cannot reject content");
    }

    const item = await ctx.db.get(args.queueId);
    if (!item) throw new Error("Queue item not found");

    // Verify the queue item belongs to this workspace
    if (item.workspaceId !== args.workspaceId) {
      throw new Error("Queue item does not belong to this workspace");
    }

    await ctx.db.patch(args.queueId, {
      status: "rejected",
      verdict: "rejected",
      feedbackText: args.feedbackText,
      resolvedAt: Date.now(),
      reviewer: auth.userId,
    });

    // Also update the draft status
    await ctx.db.patch(item.draftId, {
      status: "rejected",
      updatedAt: Date.now(),
    });
  },
});

// ═══ RESCHEDULE ═══

export const reschedule = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    queueId: v.id("approvalQueue"),
    scheduledAt: v.number(),
  },
  handler: async (ctx, args) => {
    const auth = await authorizeWorkspace(ctx, args.workspaceId);
    if (auth.role === "viewer") {
      throw new Error("Viewers cannot reschedule content");
    }

    const item = await ctx.db.get(args.queueId);
    if (!item) throw new Error("Queue item not found");

    if (item.workspaceId !== args.workspaceId) {
      throw new Error("Queue item does not belong to this workspace");
    }

    // Update approval queue item metadata with scheduled time
    await ctx.db.patch(args.queueId, {
      feedbackText: `Rescheduled for ${new Date(args.scheduledAt).toISOString()}`,
    });

    // Create or update a scheduled post for the draft
    const existingScheduled = await ctx.db
      .query("scheduledPosts")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "scheduled"),
      )
      .collect();

    const existingForDraft = existingScheduled.find(
      (sp) => sp.draftId === item.draftId,
    );

    if (existingForDraft) {
      await ctx.db.patch(existingForDraft._id, {
        scheduledAt: args.scheduledAt,
        originalTime: args.scheduledAt,
      });
    } else {
      await ctx.db.insert("scheduledPosts", {
        workspaceId: args.workspaceId,
        draftId: item.draftId,
        platform: item.platform,
        scheduledAt: args.scheduledAt,
        originalTime: args.scheduledAt,
        status: "scheduled",
        createdAt: Date.now(),
      });
    }
  },
});

// ═══ BATCH OPERATIONS ═══

export const batchApprove = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    queueIds: v.array(v.id("approvalQueue")),
    feedbackText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await authorizeWorkspace(ctx, args.workspaceId);
    if (auth.role === "viewer") {
      throw new Error("Viewers cannot approve content");
    }

    // FIX: Limit batch size to prevent mutation timeout
    const MAX_BATCH_SIZE = 20;
    if (args.queueIds.length > MAX_BATCH_SIZE) {
      throw new Error(`Batch size exceeds maximum of ${MAX_BATCH_SIZE}`);
    }

    const results: { id: string; success: boolean; error?: string }[] = [];

    for (const queueId of args.queueIds) {
      try {
        const item = await ctx.db.get(queueId);
        if (!item) {
          results.push({ id: queueId, success: false, error: "Queue item not found" });
          continue;
        }

        if (item.workspaceId !== args.workspaceId) {
          results.push({ id: queueId, success: false, error: "Not in workspace" });
          continue;
        }

        if (item.status !== "pending") {
          results.push({ id: queueId, success: false, error: "Already resolved" });
          continue;
        }

        await ctx.db.patch(queueId, {
          status: "approved",
          verdict: "approved",
          feedbackText: args.feedbackText,
          resolvedAt: Date.now(),
          reviewer: auth.userId,
        });

        await ctx.db.patch(item.draftId, {
          status: "approved",
          updatedAt: Date.now(),
        });

        results.push({ id: queueId, success: true });
      } catch (error) {
        results.push({ id: queueId, success: false, error: String(error) });
      }
    }

    return results;
  },
});

export const batchReject = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    queueIds: v.array(v.id("approvalQueue")),
    feedbackText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await authorizeWorkspace(ctx, args.workspaceId);
    if (auth.role === "viewer") {
      throw new Error("Viewers cannot reject content");
    }

    // FIX: Limit batch size to prevent mutation timeout
    const MAX_BATCH_SIZE = 20;
    if (args.queueIds.length > MAX_BATCH_SIZE) {
      throw new Error(`Batch size exceeds maximum of ${MAX_BATCH_SIZE}`);
    }

    const results: { id: string; success: boolean; error?: string }[] = [];

    for (const queueId of args.queueIds) {
      try {
        const item = await ctx.db.get(queueId);
        if (!item) {
          results.push({ id: queueId, success: false, error: "Queue item not found" });
          continue;
        }

        if (item.workspaceId !== args.workspaceId) {
          results.push({ id: queueId, success: false, error: "Not in workspace" });
          continue;
        }

        if (item.status !== "pending") {
          results.push({ id: queueId, success: false, error: "Already resolved" });
          continue;
        }

        await ctx.db.patch(queueId, {
          status: "rejected",
          verdict: "rejected",
          feedbackText: args.feedbackText,
          resolvedAt: Date.now(),
          reviewer: auth.userId,
        });

        await ctx.db.patch(item.draftId, {
          status: "rejected",
          updatedAt: Date.now(),
        });

        results.push({ id: queueId, success: true });
      } catch (error) {
        results.push({ id: queueId, success: false, error: String(error) });
      }
    }

    return results;
  },
});

export const batchReschedule = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    queueIds: v.array(v.id("approvalQueue")),
    scheduledAt: v.number(),
  },
  handler: async (ctx, args) => {
    const auth = await authorizeWorkspace(ctx, args.workspaceId);
    if (auth.role === "viewer") {
      throw new Error("Viewers cannot reschedule content");
    }

    // FIX: Limit batch size to prevent mutation timeout
    const MAX_BATCH_SIZE = 20;
    if (args.queueIds.length > MAX_BATCH_SIZE) {
      throw new Error(`Batch size exceeds maximum of ${MAX_BATCH_SIZE}`);
    }

    const results: { id: string; success: boolean; error?: string }[] = [];

    // CRITICAL FIX: Fetch scheduled posts ONCE before the loop to avoid O(M×N) query
    const existingScheduled = await ctx.db
      .query("scheduledPosts")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "scheduled"),
      )
      .collect();

    for (const queueId of args.queueIds) {
      try {
        const item = await ctx.db.get(queueId);
        if (!item) {
          results.push({ id: queueId, success: false, error: "Queue item not found" });
          continue;
        }

        if (item.workspaceId !== args.workspaceId) {
          results.push({ id: queueId, success: false, error: "Not in workspace" });
          continue;
        }

        await ctx.db.patch(queueId, {
          feedbackText: `Rescheduled for ${new Date(args.scheduledAt).toISOString()}`,
        });

        const existingForDraft = existingScheduled.find(
          (sp) => sp.draftId === item.draftId,
        );

        if (existingForDraft) {
          await ctx.db.patch(existingForDraft._id, {
            scheduledAt: args.scheduledAt,
            originalTime: args.scheduledAt,
          });
        } else {
          await ctx.db.insert("scheduledPosts", {
            workspaceId: args.workspaceId,
            draftId: item.draftId,
            platform: item.platform,
            scheduledAt: args.scheduledAt,
            originalTime: args.scheduledAt,
            status: "scheduled",
            createdAt: Date.now(),
          });
        }

        results.push({ id: queueId, success: true });
      } catch (error) {
        results.push({ id: queueId, success: false, error: String(error) });
      }
    }

    return results;
  },
});