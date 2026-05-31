import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { evaluateSelfCheck } from "./quality/selfCheckCriteria";

// ═══ CRON HANDLERS — Scheduled Jobs ═══
// These run on schedule defined in convex/crons.ts

export const resetDailyBudget = internalMutation({
  args: {},
  handler: async (ctx) => {
    // Paginate through all workspaces to avoid memory limits
    const BATCH_SIZE = 500;
    let updated = 0;
    let scanned = 0;
    let cursor: string | null = null;

    while (true) {
      const page = await ctx.db.query("workspaces").paginate({
        cursor,
        numItems: BATCH_SIZE,
      });

      for (const workspace of page.page) {
        scanned++;
        try {
          if (workspace.budgetUsedToday !== 0) {
            await ctx.db.patch(workspace._id, {
              budgetUsedToday: 0,
            });
            updated++;
          }
        } catch (error) {
          console.error(`[resetDailyBudget] Failed for workspace ${workspace._id}:`, error);
        }
      }

      if (page.isDone) break;
      cursor = page.continueCursor;
    }

    console.log(`[resetDailyBudget] Reset ${updated}/${scanned} workspaces`);
    return { updated, scanned };
  },
});

export const resetHumanizationState = internalMutation({
  args: {},
  handler: async (ctx) => {
    // Paginate through all humanization states to avoid memory limits
    const BATCH_SIZE = 500;
    let updated = 0;
    let scanned = 0;
    let cursor: string | null = null;

    while (true) {
      const page = await ctx.db
        .query("humanizationState")
        .paginate({ cursor, numItems: BATCH_SIZE });

      for (const state of page.page) {
        scanned++;
        try {
          if (state.postsToday || state.repliesToday || state.followsToday) {
            await ctx.db.patch(state._id, {
              postsToday: 0,
              repliesToday: 0,
              followsToday: 0,
              lastResetAt: Date.now(),
            });
            updated++;
          }
        } catch (error) {
          console.error(`[resetHumanizationState] Failed for ${state._id}:`, error);
        }
      }

      if (page.isDone) break;
      cursor = page.continueCursor;
    }

    console.log(`[resetHumanizationState] Reset ${updated}/${scanned} states`);
    return { updated, scanned };
  },
});

export const decayEpisodicMemory = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000; // 7 days ago

    // CRITICAL FIX: The index "by_workspace_and_time" is [workspaceId, createdAt].
    // We must provide workspaceId before we can filter by createdAt.
    // We iterate workspaces and query per-workspace to use the index correctly.
    // Paginate through all workspaces, not just first 100
    const WORKSPACE_BATCH = 100;
    const MEMORY_BATCH = 200;
    let total = 0;
    let decayed = 0;
    let cursor: string | null = null;

    while (true) {
      const page = await ctx.db
        .query("workspaces")
        .paginate({
          cursor,
          numItems: WORKSPACE_BATCH,
        });

      for (const workspace of page.page) {
        // Inner pagination: keep processing until no more old memories
        let memoryCursor: string | null = null;
        while (true) {
          const memoryPage = await ctx.db
            .query("memoryEpisodic")
            .withIndex("by_workspace_and_time", (q) =>
              q.eq("workspaceId", workspace._id).lt("createdAt", cutoff)
            )
            .paginate({ cursor: memoryCursor, numItems: MEMORY_BATCH });

          total += memoryPage.page.length;

          for (const memory of memoryPage.page) {
            try {
              if (!memory.decayedAt && memory.significance < 0.7) {
                await ctx.db.patch(memory._id, {
                  decayedAt: Date.now(),
                });
                decayed++;
              }
            } catch (error) {
              console.error(`[decayEpisodicMemory] Failed for ${memory._id}:`, error);
            }
          }

          if (memoryPage.isDone) break;
          memoryCursor = memoryPage.continueCursor;
        }
      }

      if (page.isDone) break;
      cursor = page.continueCursor;
    }

    return { total, decayed };
  },
});

export const sendDailySummary = internalMutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const workspace = await ctx.db.get(args.workspaceId);
    if (!workspace?.telegramChatId) return;

    // Calculate "today" relative to the workspace's timezone.
    // Convex runs in UTC, so we compute the local midnight offset.
    const now = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;
    // Approximate offset: this is imperfect around DST changes.
    // TODO: Replace with a proper timezone library (e.g. date-fns-tz) when available.
    const tzOffset = workspace.timezone === "America/New_York" ? -5 * 60 * 60 * 1000
      : workspace.timezone === "America/Los_Angeles" ? -8 * 60 * 60 * 1000
      : workspace.timezone === "Europe/London" ? 0
      : workspace.timezone === "Asia/Tokyo" ? 9 * 60 * 60 * 1000
      : 0; // UTC fallback
    const localMidnight = now - (now % DAY_MS) + tzOffset;
    const dayStart = localMidnight > now ? localMidnight - DAY_MS : localMidnight;

    // Get counts using indexes
    const publishedToday = (await ctx.db
      .query("contentDrafts")
      .withIndex("by_workspace_status_published", (q) =>
        q.eq("workspaceId", args.workspaceId)
          .eq("status", "published")
          .gte("publishedAt", dayStart)
      )
      .collect()).length;

    const pendingCount = (await ctx.db
      .query("contentDrafts")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId)
          .eq("status", "pending_review")
      )
      .collect()).length;

    // Schedule the Telegram notification
    await ctx.scheduler.runAfter(0, internal.telegram.notify.sendDailySummary, {
      chatId: workspace.telegramChatId,
      postsPublished: publishedToday,
      draftsPending: pendingCount,
      costUsed: `$${workspace.budgetUsedToday.toFixed(2)}`,
    });
  },
});

// ═══ M6: Process PENDING compliance checks ═══
// Queries all compliance checks with verdict "PENDING" and evaluates
// them using the pod's self-check criteria, updating scores/verdict.

export const processPendingComplianceChecks = internalMutation({
  args: {},
  handler: async (ctx) => {
    let processed = 0;
    let updated = 0;
    let errors = 0;

    // CRITICAL FIX: Process pending compliance checks in batches to avoid
    // fetching thousands of items and hitting mutation time/memory limits.
    const BATCH_SIZE = 100;

    // Fetch all PENDING compliance checks using the verdict index
    const pendingChecks = await ctx.db
      .query("complianceChecks")
      .withIndex("by_verdict", (q) => q.eq("verdict", "PENDING"))
      .take(BATCH_SIZE);

    processed = pendingChecks.length;

    for (const check of pendingChecks) {
      try {
        // Fetch the associated content draft to get the content and pod info
        const draft = await ctx.db.get(check.draftId);
        if (!draft) {
          // Draft was deleted — mark check as BLOCKED
          await ctx.db.patch(check._id, {
            verdict: "BLOCK",
            qualityScore: 0,
            complianceScore: 0,
            brandScore: 0,
          });
          continue;
        }

        // Run self-check evaluation using the pod's criteria
        const selfCheckResult = evaluateSelfCheck(
          check.podName,
          draft.content,
          draft.platform,
          draft.metadata as Record<string, unknown> | undefined,
        );

        // Determine verdict based on self-check score
        const verdict = determineVerdict(selfCheckResult.totalScore);

        // Update the compliance check with evaluated scores
        await ctx.db.patch(check._id, {
          verdict,
          brandScore: selfCheckResult.criteria.find((c) => c.name === "Brand voice score")?.score ?? selfCheckResult.totalScore,
          complianceScore: selfCheckResult.totalScore,
          qualityScore: selfCheckResult.totalScore,
          issues: selfCheckResult.criteria
            .filter((c) => c.score < 0.5)
            .map((c) => ({
              type: "quality_check",
              description: c.details,
              severity: c.score < 0.3 ? "high" : "medium",
            })),
          suggestions: selfCheckResult.criteria
            .filter((c) => c.score < 0.7)
            .map((c) => `Improve ${c.name} (current: ${Math.round(c.score * 100)}%)`),
        });

        updated++;
      } catch (error) {
        console.error(`[processPendingComplianceChecks] Error processing check ${check._id}:`, error);
        errors++;
      }
    }

    return { processed, updated, errors };
  },
});

function determineVerdict(score: number): "APPROVE" | "FLAG" | "BLOCK" {
  if (score >= 0.8) return "APPROVE";
  if (score >= 0.5) return "FLAG";
  return "BLOCK";
}

// ═══ GOOGLE CALENDAR SYNC CRON ═══
// Syncs scheduled posts to Google Calendar for all active integrations

export const syncGoogleCalendar = internalMutation({
  args: {},
  handler: async (ctx) => {
    // Paginate through calendar integrations to avoid memory limits
    const BATCH_SIZE = 500;
    let synced = 0;
    let errors = 0;
    let scanned = 0;
    let cursor: string | null = null;

    // HIGH FIX: Stagger scheduling to avoid rate limits
    // Google Calendar API: 300 requests/60 seconds per user
    const STAGGER_MS = 5000; // 5 seconds between each integration

    while (true) {
      const page = await ctx.db
        .query("calendarIntegrations")
        .paginate({ cursor, numItems: BATCH_SIZE });

      const activeIntegrations = page.page.filter(
        (i) => i.syncEnabled && i.status === "active",
      );

      scanned += page.page.length;

      for (let i = 0; i < activeIntegrations.length; i++) {
        const integration = activeIntegrations[i];
        try {
          await ctx.scheduler.runAfter(
            (synced + i) * STAGGER_MS,
            internal.calendar.actions.syncToGoogleCalendar,
            { workspaceId: integration.workspaceId }
          );
          synced++;
        } catch (error) {
          console.error(`[syncGoogleCalendar] Failed for workspace ${integration.workspaceId}:`, error);
          errors++;
        }
      }

      if (page.isDone) break;
      cursor = page.continueCursor;
    }

    return { synced, errors, total: synced + errors };
  },
});

// ═══ CLEANUP EXPIRED OAUTH STATES ═══
// calendarOAuthStates are temporary CSRF tokens that expire after 15 minutes.
// This cron prevents unbounded growth of stale state records.

export const cleanupExpiredOAuthStates = internalMutation({
  args: {},
  handler: async (ctx) => {
    const EXPIRY_MS = 15 * 60 * 1000; // 15 minutes
    const cutoff = Date.now() - EXPIRY_MS;

    // OAuth states have no time index, so we paginate and delete expired ones.
    // The table stays small because states are short-lived.
    const BATCH_SIZE = 500;
    let deleted = 0;
    let scanned = 0;
    let cursor: string | null = null;

    while (true) {
      const page = await ctx.db
        .query("calendarOAuthStates")
        .paginate({ cursor, numItems: BATCH_SIZE });

      for (const state of page.page) {
        scanned++;
        if (state.createdAt < cutoff) {
          try {
            await ctx.db.delete(state._id);
            deleted++;
          } catch (error) {
            console.error(`[cleanupExpiredOAuthStates] Failed to delete ${state._id}:`, error);
          }
        }
      }

      if (page.isDone) break;
      cursor = page.continueCursor;
    }

    console.log(`[cleanupExpiredOAuthStates] Deleted ${deleted}/${scanned} expired states`);
    return { deleted, scanned };
  },
});