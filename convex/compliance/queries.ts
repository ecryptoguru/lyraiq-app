import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceView, authorizeWorkspaceWrite } from "../lib/auth";

// ═══ COMPLIANCE TEMPLATES ═══

export const getTemplates = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    return await ctx.db
      .query("complianceTemplates")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();
  },
});

export const getDefaultTemplates = query({
  args: {},
  handler: async (_ctx) => {
    // Public data — no auth needed
    return [
      { name: "SEBI", description: "Securities and Exchange Board of India — financial claims compliance", region: "India" },
      { name: "SEC", description: "US Securities and Exchange Commission — investment claims compliance", region: "US" },
      { name: "GDPR", description: "General Data Protection Regulation — EU data privacy", region: "EU" },
      { name: "DPDP", description: "Digital Personal Data Protection Act — India data privacy", region: "India" },
      { name: "CCPA", description: "California Consumer Privacy Act — US data privacy", region: "US-CA" },
      { name: "FTC", description: "Federal Trade Commission — US advertising standards", region: "US" },
    ];
  },
});

// ═══ COMPLIANCE CHECKS ═══

export const getChecks = query({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.optional(v.id("contentDrafts")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);
    const limit = args.limit ?? 100;

    if (args.draftId) {
      return await ctx.db
        .query("complianceChecks")
        .withIndex("by_workspace_draft", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("draftId", args.draftId!)
        )
        .order("desc")
        .take(limit);
    }
    return await ctx.db
      .query("complianceChecks")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .order("desc")
      .take(limit);
  },
});

export const createCheck = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    podName: v.string(),
    verdict: v.string(),
    brandScore: v.number(),
    complianceScore: v.number(),
    qualityScore: v.number(),
    issues: v.optional(v.array(v.object({
      type: v.string(),
      description: v.string(),
      severity: v.string(),
    }))),
    suggestions: v.optional(v.array(v.string())),
    regulatoryReferences: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    // SECURITY FIX: Only workspace members can create compliance checks
    await authorizeWorkspaceWrite(ctx, args.workspaceId);

    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace) throw new Error("Workspace not found");

    return await ctx.db.insert("complianceChecks", {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      podName: args.podName,
      verdict: args.verdict as "PENDING" | "APPROVE" | "FLAG" | "BLOCK",
      brandScore: args.brandScore,
      complianceScore: args.complianceScore,
      qualityScore: args.qualityScore,
      issues: args.issues,
      suggestions: args.suggestions,
      regulatoryReferences: args.regulatoryReferences,
      createdAt: Date.now(),
    });
  },
});