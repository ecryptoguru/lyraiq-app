import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceView } from "../lib/auth";

export const create = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    campaignId: v.optional(v.id("campaigns")),
    briefId: v.optional(v.id("briefs")),
    artifactType: v.string(),
    data: v.object({
      content: v.optional(v.string()),
      summary: v.optional(v.string()),
      keywords: v.optional(v.array(v.string())),
      metadata: v.optional(v.record(v.string(), v.any())),
    }),
    producedBy: v.string(),
  },
  handler: async (ctx, args) => {
    // CRITICAL FIX: Add authorization to prevent IDOR
    await authorizeWorkspace(ctx, args.workspaceId);

    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace) throw new Error("Workspace not found");

    const existing = await ctx.db
      .query("campaignArtifacts")
      .withIndex("by_workspace_type", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("artifactType", args.artifactType)
      )
      .filter((q) => q.eq(q.field("isActive"), true))
      .first();

    let version = 1;
    if (existing) {
      await ctx.db.patch(existing._id, { isActive: false });
      version = existing.version + 1;
    }

    const artifactId = await ctx.db.insert("campaignArtifacts", {
      workspaceId: args.workspaceId,
      campaignId: args.campaignId,
      briefId: args.briefId,
      artifactType: args.artifactType,
      data: args.data,
      producedBy: args.producedBy,
      consumedBy: [],
      version,
      isActive: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    return artifactId;
  },
});

export const listActive = query({
  args: {
    workspaceId: v.id("workspaces"),
    campaignId: v.optional(v.id("campaigns")),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    let q = ctx.db
      .query("campaignArtifacts")
      .withIndex("by_workspace_type", (q) =>
        q.eq("workspaceId", args.workspaceId)
      );

    if (args.campaignId) {
      q = ctx.db
        .query("campaignArtifacts")
        .withIndex("by_workspace_campaign", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("campaignId", args.campaignId)
        );
    }

    const all = await q.collect();
    return all.filter((a) => a.isActive);
  },
});

export const consume = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    artifactId: v.id("campaignArtifacts"),
    consumedBy: v.string(),
  },
  handler: async (ctx, args) => {
    // Verify workspace access
    await authorizeWorkspace(ctx, args.workspaceId);

    const artifact = await ctx.db.get(args.artifactId);
    if (!artifact) throw new Error("Artifact not found");

    // Verify artifact belongs to workspace
    if (artifact.workspaceId !== args.workspaceId) {
      throw new Error("Artifact does not belong to this workspace");
    }

    await ctx.db.patch(args.artifactId, {
      consumedBy: [...(artifact.consumedBy ?? []), args.consumedBy],
      updatedAt: Date.now(),
    });
  },
});

export const getByType = query({
  args: {
    workspaceId: v.id("workspaces"),
    artifactType: v.string(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const results = await ctx.db
      .query("campaignArtifacts")
      .withIndex("by_active", (q) =>
        q
          .eq("workspaceId", args.workspaceId)
          .eq("artifactType", args.artifactType)
          .eq("isActive", true)
      )
      .first();

    return results ?? null;
  },
});

export const getContext = query({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.string(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const relevantTypes = getRelevantArtifactTypes(args.podName);
    const artifacts = await ctx.db
      .query("campaignArtifacts")
      .withIndex("by_workspace_type", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();

    return artifacts.filter(
      (a) => a.isActive && relevantTypes.includes(a.artifactType)
    );
  },
});

function getRelevantArtifactTypes(podName: string): string[] {
  const mapping: Record<string, string[]> = {
    contentFactory: ["avatar", "offer", "awareness_map", "mechanism", "objection_map", "campaign_brief"],
    complianceGuard: ["objection_map", "campaign_brief"],
    paidGrowth: ["avatar", "offer", "awareness_map", "mechanism", "headline_set", "angle_set"],
    emailEngine: ["avatar", "offer", "awareness_map", "mechanism"],
    salesMachine: ["avatar", "offer", "mechanism", "objection_map"],
    imageStudio: ["awareness_map", "mechanism", "campaign_brief"],
    strategyBrain: [],
    seoEngine: ["keywordMap"],
    engagementHub: ["avatar", "campaign_brief"],
    growthRetention: ["avatar", "offer"],
  };
  return mapping[podName] ?? [];
}