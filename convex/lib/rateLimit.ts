import { internal } from "../_generated/api";
import type { ActionCtx } from "../_generated/server";

const WINDOW_MS = 60 * 1000; // 1 minute window
const MAX_REQUESTS_PER_WINDOW = 30; // 30 chat requests per minute per workspace

/**
 * Check if a workspace action is within rate limits.
 * Returns true if allowed, false if rate limited.
 *
 * Uses a sliding window: if the window has expired, reset the count.
 * Otherwise increment and check against max.
 */
export async function checkRateLimit(
  ctx: ActionCtx,
  workspaceId: string,
  action: string,
): Promise<boolean> {
  const now = Date.now();

  const limit = await ctx.runQuery(internal.rateLimit.queries.getLimit, {
    workspaceId,
    action,
  });

  if (!limit) {
    // First request — create the limit record
    await ctx.runMutation(internal.rateLimit.mutations.createLimit, {
      workspaceId,
      action,
      lastRequestAt: now,
      requestCount: 1,
      windowStart: now,
    });
    return true;
  }

  if (now - limit.windowStart > WINDOW_MS) {
    // Window expired — reset
    await ctx.runMutation(internal.rateLimit.mutations.updateLimit, {
      workspaceId,
      action,
      lastRequestAt: now,
      requestCount: 1,
      windowStart: now,
    });
    return true;
  }

  if (limit.requestCount >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }

  // Within window and under limit — increment
  await ctx.runMutation(internal.rateLimit.mutations.updateLimit, {
    workspaceId,
    action,
    lastRequestAt: now,
    requestCount: limit.requestCount + 1,
    windowStart: limit.windowStart,
  });
  return true;
}
