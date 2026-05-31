import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceView, authorizeWorkspaceAdmin } from "../lib/auth";
import { HIGH_RISK_ACTIONS, DAILY_ACTION_CAPS, type HighRiskAction } from "../lib/budgetGate";

// ═══ AUTONOMY LEVELS ═══
// HIGH_RISK_ACTIONS are NEVER auto-approved, even in graduated mode.
// This prevents uncontrolled spending, cold outreach without oversight,
// or data exfiltration regardless of autonomy setting.

export const AUTONOMY_LEVELS = {
  supervised: {
    label: "Supervised",
    description: "Every action requires human approval",
    autoApproveRules: [] as string[],
  },
  auto_publish: {
    label: "Auto-Publish",
    description: "Low-risk actions auto-approve, high-risk needs approval",
    autoApproveRules: ["social_post", "engagement_reply", "seo_update", "email_nurture"],
  },
  graduated: {
    label: "Graduated",
    description: "Most actions auto-approve, but high-risk actions ALWAYS need approval",
    // NOTE: Even in graduated mode, HIGH_RISK_ACTIONS are blocked from auto-approve.
    // The "*" here means "all actions except high-risk ones".
    autoApproveRules: ["*"],
  },
} as const;

export type AutonomyLevel = keyof typeof AUTONOMY_LEVELS;

// ═══ CHECK AUTONOMY ═══
export const shouldAutoApprove = query({
  args: {
    workspaceId: v.id("workspaces"),
    actionType: v.string(),
    riskLevel: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace) return { autoApprove: false, reason: "Workspace not found" };

    // ── SECURITY: High-risk actions are NEVER auto-approved ──
    // This applies to ALL autonomy levels, including graduated.
    if (HIGH_RISK_ACTIONS.includes(args.actionType as HighRiskAction)) {
      return {
        autoApprove: false,
        reason: `Action "${args.actionType}" is classified as high-risk and ALWAYS requires human approval, regardless of autonomy level.`,
      };
    }

    const level = workspace.autonomyLevel as string;
    const config = AUTONOMY_LEVELS[level as keyof typeof AUTONOMY_LEVELS];

    if (!config) {
      return { autoApprove: false, reason: "Unknown autonomy level" };
    }

    // Graduated: auto-approve most actions (but high-risk already blocked above)
    if (level === "graduated") {
      // Check daily volume cap
      const dailyCap = DAILY_ACTION_CAPS[args.actionType];
      if (dailyCap !== undefined) {
        // Count today's actions of this type from episodic memory
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayEpisodes = await ctx.db
          .query("memoryEpisodic")
          .withIndex("by_workspace_pod", (q) => q.eq("workspaceId", args.workspaceId).eq("podName", "system"))
          .collect();
        
        const actionCount = todayEpisodes.filter(
          (e) => e.eventType === "action_auto_approved" && e.createdAt >= today.getTime(),
        ).length;

        if (actionCount >= dailyCap) {
          return {
            autoApprove: false,
            reason: `Daily volume cap reached for "${args.actionType}" (${dailyCap}/${dailyCap}). Human approval required.`,
          };
        }
      }

      return { autoApprove: true, reason: "Graduated autonomy — action auto-approved" };
    }

    // Supervised: everything needs approval
    if (level === "supervised") {
      return { autoApprove: false, reason: "Supervised mode — all actions require approval" };
    }

    // Auto-publish: check if action type is in auto-approve list
    const isAutoApproved = (config.autoApproveRules as string[]).includes(args.actionType);
    const riskOverride = args.riskLevel === "high";

    if (isAutoApproved && !riskOverride) {
      return { autoApprove: true, reason: `Action type "${args.actionType}" auto-approved in ${config.label} mode` };
    }

    return { autoApprove: false, reason: `Action type "${args.actionType}" requires approval in ${config.label} mode` };
  },
});

// ═══ UPDATE AUTONOMY LEVEL ═══
export const updateAutonomyLevel = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    newLevel: v.string(),
  },
  handler: async (ctx, args) => {
    const auth = await authorizeWorkspaceAdmin(ctx, args.workspaceId);

    const validLevels = ["supervised", "auto_publish", "graduated"];
    if (!validLevels.includes(args.newLevel)) {
      throw new Error(`Invalid autonomy level: ${args.newLevel}. Must be one of: ${validLevels.join(", ")}`);
    }

    await ctx.db.patch(args.workspaceId, {
      autonomyLevel: args.newLevel as "supervised" | "auto_publish" | "graduated",
    });

    // Log the autonomy change as an episodic memory
    await ctx.db.insert("memoryEpisodic", {
      workspaceId: args.workspaceId,
      podName: "system",
      eventType: "autonomy_change",
      summary: `Autonomy level changed to ${args.newLevel} by ${auth.role} (userId: ${auth.userId})`,
      significance: 0.8,
      metadata: { details: `changedBy:${auth.userId},role:${auth.role}` },
      parentEpisodeId: undefined,
      createdAt: Date.now(),
      decayedAt: undefined,
    });

    return { success: true, newLevel: args.newLevel };
  },
});

// ═══ CHECK BUDGET ═══
export const checkBudget = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace) return null;

    return {
      dailyBudget: workspace.dailyBudgetUsd,
      spentToday: workspace.budgetUsedToday,
      remaining: workspace.dailyBudgetUsd - workspace.budgetUsedToday,
      percentageUsed: (workspace.budgetUsedToday / workspace.dailyBudgetUsd) * 100,
      autonomyLevel: workspace.autonomyLevel,
    };
  },
});

// ═══ RESET DAILY BUDGET ═══ (Called by cron at midnight)
export const resetDailyBudget = mutation({
  args: {},
  handler: async (ctx) => {
    // Internal cron job — uses system context, no user auth
    const workspaces = await ctx.db.query("workspaces").collect();
    for (const workspace of workspaces) {
      await ctx.db.patch(workspace._id, {
        budgetUsedToday: 0,
      });
    }
  },
});

// ═══ TRACK SPEND ═══
export const trackSpend = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    amount: v.number(),
    podName: v.string(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    // SECURITY FIX: Add authorization to prevent arbitrary budget inflation
    const auth = await authorizeWorkspace(ctx, args.workspaceId);

    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace) throw new Error("Workspace not found");

    const newTotal = workspace.budgetUsedToday + args.amount;

    await ctx.db.patch(args.workspaceId, {
      budgetUsedToday: newTotal,
    });

    // Create a trace for observability
    await ctx.db.insert("agentTraces", {
      workspaceId: args.workspaceId,
      podName: args.podName,
      model: "budget_tracking",
      threadId: undefined,
      parentWorkflowId: undefined,
      inputTokens: 0,
      outputTokens: 0,
      totalCost: args.amount,
      latencyMs: 0,
      qualityScore: undefined,
      createdAt: Date.now(),
    });

    // Check if budget exceeds threshold
    const budgetLimit = workspace.dailyBudgetUsd;
    const percentage = (newTotal / budgetLimit) * 100;

    return {
      previousSpend: workspace.budgetUsedToday,
      newSpend: newTotal,
      budgetLimit,
      percentageUsed: percentage,
      warning: percentage >= 80 ? "Budget usage exceeds 80%" : null,
    };
  },
});