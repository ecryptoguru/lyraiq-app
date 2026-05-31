import { api, internal } from "../_generated/api";
import { ActionCtx } from "../_generated/server";
import { Id } from "../_generated/dataModel";
import { Agent } from "@convex-dev/agent";
import { scrubPII } from "./piiScrubbing";
import { estimateLLMCost } from "./budgetGate";

export interface SafeGenerateOptions {
  workspaceId: Id<"workspaces">;
  prompt: string;
  podName: string;
  threadId?: string;
  model: string;
  estimatedInputTokens?: number;
  estimatedOutputTokens?: number;
}

export interface SafeGenerateResult {
  text: string;
  threadId: string;
  cost: number;
  steps?: Record<string, unknown>[];
}

/**
 * Safely generate text from an agent with budget, PII, and rate-limit guards.
 * Call this INSTEAD of agent.generateText() in all action handlers.
 */
export async function safeGenerateText(
  ctx: ActionCtx,
  agent: Agent,
  options: SafeGenerateOptions,
): Promise<SafeGenerateResult> {
  // 1. Budget gate
  const budget = await ctx.runQuery(api.autonomy.queries.checkBudget, {
    workspaceId: options.workspaceId,
  });

  if (!budget || budget.remaining <= 0) {
    throw new Error(
      `Budget exceeded: $${budget?.spentToday ?? 0}/$${budget?.dailyBudget ?? 0}. ` +
        `Increase daily budget or wait for reset.`,
    );
  }

  // 2. Rate-limit gate
  const rateLimit = await ctx.runQuery(internal.rateLimit.queries.getLimit, {
    workspaceId: options.workspaceId,
    action: `${options.podName}_generate`,
  });

  const now = Date.now();
  const windowMs = 60_000; // 1 minute window
  if (rateLimit && now - rateLimit.windowStart < windowMs) {
    if (rateLimit.requestCount >= 10) {
      throw new Error(
        `Rate limit exceeded for ${options.podName}: ${rateLimit.requestCount} requests in the last minute.`,
      );
    }
  }

  // 3. Thread ID (crypto-random to avoid collisions)
  const threadId = options.threadId || crypto.randomUUID();

  // 4. PII scrubbing
  const { scrubbed: cleanPrompt, detected } = scrubPII(options.prompt);
  if (detected.length > 0) {
    console.warn(
      `[${options.podName}] PII scrubbed from prompt: ${detected.map((d) => d.type).join(", ")}`,
    );
  }

  // 5. Generate text
  const result = await agent.generateText(ctx, { threadId }, { prompt: cleanPrompt });

  // 6. Estimate cost and track spend
  const estimatedCost = estimateLLMCost(
    options.model,
    options.estimatedInputTokens ?? Math.ceil(cleanPrompt.length / 4),
    options.estimatedOutputTokens ?? Math.ceil((result.text?.length ?? 0) / 4),
  );

  try {
    await ctx.runMutation(api.lib.budgetGate.spendBudget, {
      workspaceId: options.workspaceId,
      amountUsd: estimatedCost,
      actionType: `${options.podName}_generate`,
    });
  } catch (budgetErr) {
    console.error(`[${options.podName}] Failed to track spend:`, budgetErr);
  }

  // 7. Update rate limit
  try {
    if (rateLimit && now - rateLimit.windowStart < windowMs) {
      await ctx.runMutation(internal.rateLimit.queries.updateLimit, {
        workspaceId: options.workspaceId,
        action: `${options.podName}_generate`,
        lastRequestAt: now,
        requestCount: rateLimit.requestCount + 1,
        windowStart: rateLimit.windowStart,
      });
    } else {
      await ctx.runMutation(internal.rateLimit.queries.createLimit, {
        workspaceId: options.workspaceId,
        action: `${options.podName}_generate`,
        lastRequestAt: now,
        requestCount: 1,
        windowStart: now,
      });
    }
  } catch (rateErr) {
    console.error(`[${options.podName}] Failed to update rate limit:`, rateErr);
  }

  return { text: result.text ?? "", threadId, cost: estimatedCost, steps: result.steps };
}
