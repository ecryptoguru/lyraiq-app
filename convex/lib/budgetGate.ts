/**
 * ═══ BUDGET ENFORCEMENT GATE ═══
 * 
 * Hard enforcement layer that prevents LLM calls when budget is exceeded.
 * This is the CIRCUIT BREAKER that the tracking-only system was missing.
 * 
 * Usage: Call `checkBudgetGate()` before every LLM call.
 * Throws if the workspace has exceeded its daily budget.
 */

import { QueryCtx, internalQuery, mutation } from "../_generated/server";
import { Id } from "../_generated/dataModel";
import { v } from "convex/values";
import { authorizeWorkspaceWrite } from "./auth";

// Budget thresholds
const WARNING_THRESHOLD = 0.8;  // 80% — warn but allow
const HARD_LIMIT_THRESHOLD = 1.0; // 100% — hard block
const ABSOLUTE_MAX_THRESHOLD = 1.1; // 110% — emergency block (for rounding tolerance)

interface BudgetGateResult {
  allowed: boolean;
  reason?: string;
  budgetUsedToday: number;
  dailyBudgetUsd: number;
  percentageUsed: number;
  remainingBudget: number;
}

/**
 * Check if a workspace is within budget before making an LLM call.
 * Returns a result object with `allowed: true/false` and budget details.
 * Call this BEFORE every LLM call.
 */
export async function checkBudgetGate(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
): Promise<BudgetGateResult> {
  const workspace = await ctx.db.get(workspaceId);
  if (!workspace) {
    return {
      allowed: false,
      reason: "Workspace not found",
      budgetUsedToday: 0,
      dailyBudgetUsd: 0,
      percentageUsed: 0,
      remainingBudget: 0,
    };
  }

  const budgetUsed = workspace.budgetUsedToday;
  const budgetLimit = workspace.dailyBudgetUsd;
  const percentageUsed = budgetLimit > 0 ? (budgetUsed / budgetLimit) * 100 : 100;
  const remaining = Math.max(0, budgetLimit - budgetUsed);

  // Emergency block: 110% of budget
  if (budgetUsed >= budgetLimit * ABSOLUTE_MAX_THRESHOLD) {
    return {
      allowed: false,
      reason: `Budget emergency: $${budgetUsed.toFixed(2)} used of $${budgetLimit.toFixed(2)} daily limit (${percentageUsed.toFixed(1)}%). All operations blocked.`,
      budgetUsedToday: budgetUsed,
      dailyBudgetUsd: budgetLimit,
      percentageUsed,
      remainingBudget: 0,
    };
  }

  // Hard block: 100% of budget
  if (budgetUsed >= budgetLimit * HARD_LIMIT_THRESHOLD) {
    return {
      allowed: false,
      reason: `Daily budget exhausted: $${budgetUsed.toFixed(2)} used of $${budgetLimit.toFixed(2)} (${percentageUsed.toFixed(1)}%). Increase budget or wait for daily reset.`,
      budgetUsedToday: budgetUsed,
      dailyBudgetUsd: budgetLimit,
      percentageUsed,
      remainingBudget: 0,
    };
  }

  // Warning: 80%+ of budget — still allowed but include warning
  if (percentageUsed >= WARNING_THRESHOLD * 100) {
    return {
      allowed: true,
      reason: `Budget warning: ${percentageUsed.toFixed(1)}% of daily budget used ($${budgetUsed.toFixed(2)}/$${budgetLimit.toFixed(2)}). $${remaining.toFixed(2)} remaining.`,
      budgetUsedToday: budgetUsed,
      dailyBudgetUsd: budgetLimit,
      percentageUsed,
      remainingBudget: remaining,
    };
  }

  // Within budget
  return {
    allowed: true,
    budgetUsedToday: budgetUsed,
    dailyBudgetUsd: budgetLimit,
    percentageUsed,
    remainingBudget: remaining,
  };
}

/**
 * Get a rough cost estimate for an LLM call before making it.
 * Helps with budget awareness but is NOT a substitute for actual tracking.
 */
export function estimateLLMCost(model: string, inputTokens: number, outputTokens: number): number {
  // Pricing per 1M tokens (approximate, as of 2025)
  const PRICING: Record<string, { input: number; output: number }> = {
    "gpt-5.4": { input: 15, output: 60 },
    "gpt-5.4-mini": { input: 1.5, output: 6 },
    "gpt-5.4-nano": { input: 0.3, output: 1.2 },
    "gpt-image-2": { input: 40, output: 0 }, // Per image, not per token
  };

  const pricing = PRICING[model] ?? PRICING["gpt-5.4-mini"];
  return (inputTokens / 1_000_000 * pricing.input) + (outputTokens / 1_000_000 * pricing.output);
}

/**
 * Actions that are NEVER auto-approved, even in graduated mode.
 * These have financial, reputational, or legal risk.
 */
export const HIGH_RISK_ACTIONS = [
  "ad_campaign",       // Spending money on ads
  "cold_outreach",     // Reaching out to strangers
  "email_blast",       // Mass email
  "payment",           // Any financial transaction
  "data_export",       // Data exfiltration risk
  "account_change",    // Account setting changes
  "compliance_override", // Bypassing compliance
] as const;

export type HighRiskAction = typeof HIGH_RISK_ACTIONS[number];

/**
 * Check if an action type is high-risk (never auto-approvable).
 */
export function isHighRiskAction(actionType: string): boolean {
  return (HIGH_RISK_ACTIONS as readonly string[]).includes(actionType);
}

/**
 * Daily volume caps per action type to prevent runaway automation.
 */
export const DAILY_ACTION_CAPS: Record<string, number> = {
  social_post: 20,          // Max 20 posts per day per workspace
  ad_campaign: 3,           // Max 3 ad campaigns per day
  cold_outreach: 10,        // Max 10 cold outreaches per day
  email_blast: 5,           // Max 5 email blasts per day
  engagement_reply: 50,      // Max 50 auto-replies per day
  seo_update: 10,           // Max 10 SEO updates per day
};

/**
 * Get the daily cap for an action type. Returns Infinity if no cap is defined.
 */
export function getDailyActionCap(actionType: string): number {
  return DAILY_ACTION_CAPS[actionType] ?? Infinity;
}

/**
 * ═══ ATOMIC BUDGET SPEND ═══
 *
 * Mutation that checks AND deducts budget in a single transaction.
 * This closes the race condition where checkBudgetGate() passes but
 * the budget update happens later, allowing concurrent calls to both pass.
 *
 * Always use this instead of checkBudgetGate() + separate patch.
 */
export const spendBudget = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    amountUsd: v.number(),
    actionType: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // SECURITY FIX: Use authorizeWorkspaceWrite instead of authorizeWorkspace
    // to prevent viewers from triggering budget deductions
    await authorizeWorkspaceWrite(ctx, args.workspaceId);

    if (args.amountUsd <= 0) {
      throw new Error("amountUsd must be positive");
    }

    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace) {
      throw new Error("Workspace not found");
    }

    const budgetUsed = workspace.budgetUsedToday;
    const budgetLimit = workspace.dailyBudgetUsd;
    const newBudgetUsed = budgetUsed + args.amountUsd;

    // Hard block: spending would exceed 110% emergency threshold
    if (newBudgetUsed >= budgetLimit * ABSOLUTE_MAX_THRESHOLD) {
      throw new Error(
        `Budget emergency: spending $${args.amountUsd.toFixed(4)} would bring total to $${newBudgetUsed.toFixed(2)}, exceeding 110% of $${budgetLimit.toFixed(2)} daily limit.`,
      );
    }

    // Hard block: spending would exceed 100% limit
    if (newBudgetUsed > budgetLimit) {
      throw new Error(
        `Daily budget exhausted: spending $${args.amountUsd.toFixed(4)} would exceed daily limit of $${budgetLimit.toFixed(2)} ($${budgetUsed.toFixed(2)} already used).`,
      );
    }

    // Volume cap check: callers should also enforce DAILY_ACTION_CAPS
    // for their action type. If actionType is provided, verify the cap.
    // Note: Volume caps are enforced per-action-type and require querying
    // the count of actions today, which is not available in this mutation
    // context. The caller is responsible for checking volume caps separately
    // using checkVolumeCap() or equivalent logic before calling spendBudget.

    // Atomically update budget within the same transaction
    await ctx.db.patch(args.workspaceId, {
      budgetUsedToday: newBudgetUsed,
    });

    const remaining = Math.max(0, budgetLimit - newBudgetUsed);

    return {
      success: true,
      budgetUsed: newBudgetUsed,
      budgetRemaining: remaining,
    };
  },
});

/**
 * Internal query to check budget gate from actions.
 * Actions cannot use ctx.db directly, so this wraps checkBudgetGate
 * as a callable query.
 */
export const checkBudget = internalQuery({
  args: {
    workspaceId: v.id("workspaces"),
  },
  handler: async (ctx, args) => {
    return await checkBudgetGate(ctx, args.workspaceId);
  },
});