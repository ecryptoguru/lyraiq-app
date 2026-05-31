import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid } from "./types";
import {
  getCampaignArtifacts,
  writeAgentTrace,
  shouldAutoApprove,
  notifyTelegram,
} from "./shared";
import {
  addHumanTexture,
  selectHookType,
  calculateOptimalPostTime,
  generateReplyDepthVariation,
} from "../../humanization/engine";

// ═══════════════════════════════════════════════════
// DISTRIBUTION — Scheduling & Publishing Tools
// ═══════════════════════════════════════════════════

/**
 * Map a humanization state DB record to the engine's HumanizationState interface.
 */
function mapHumanState(
  state: Record<string, unknown> | null,
  workspaceId: string,
  platform: string,
) {
  if (!state) return null;
  return {
    workspaceId,
    platform,
    postsToday: (state.postsToday as number) ?? 0,
    repliesToday: (state.repliesToday as number) ?? 0,
    followsToday: (state.followsToday as number) ?? 0,
    lastPostTime: state.lastPostTime as number | undefined,
    lastHookType: state.lastHookType as string | undefined,
    recentHashtags: state.recentHashtags as string[] | undefined,
    lastResetAt: (state.lastResetAt as number) ?? Date.now(),
  };
}

export const distributionTools = {
  // ─── Shared ───
  getCampaignArtifacts,
  shouldAutoApprove,
  writeAgentTrace,
  notifyTelegram,

  // ─── Platform Constraints ───
  getPlatformConstraints: createTool({
    description: "Get content constraints for a specific platform (max length, format, hashtag limits).",
    inputSchema: z.object({
      platform: z.enum(["x", "linkedin", "instagram", "facebook", "youtube", "email", "blog"]).describe("Target platform"),
    }),
    execute: async (ctx, input) => {
      try {
        const constraints = await ctx.runQuery(internal.distribution.queries.getConstraints, {
          platform: input.platform,
        });
        return { success: true, ...constraints };
      } catch (error) {
        console.error(`[getPlatformConstraints] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          platform: input.platform,
        };
      }
    },
  }),

  // ─── Humanization State ───
  getHumanizationState: createTool({
    description: "Get the current humanization state for a workspace + platform. Returns hook history, daily counts, and timing data used to make content feel more organic.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      platform: z.string().describe("Platform to get state for (x, linkedin, instagram, email)"),
    }),
    execute: async (ctx, input) => {
      try {
        const state = await ctx.runQuery(internal.humanization.queries.getHumanizationState, {
          workspaceId: wid(input.workspaceId),
          platform: input.platform,
        });
        return { success: true, state: state ?? null };
      } catch (error) {
        console.error(`[getHumanizationState] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
  }),

  // ─── Humanize Content ───
  humanizeContent: createTool({
    description: "Apply humanization transformations to content before publishing. Adds emoji texture, hook variety, sentence variance, conversational fillers, paragraph breaking, and punctuation variance. Returns the humanized content.",
    inputSchema: z.object({
      content: z.string().describe("Raw content to humanize"),
      platform: z.string().describe("Target platform (x, linkedin, instagram, email, blog)"),
      workspaceId: z.string().describe("Workspace ID for state tracking"),
      contentType: z.optional(z.enum(["post", "reply"])).describe("Content type: post (default) or reply. Reply gets depth variation."),
    }),
    execute: async (ctx, input) => {
      try {
        const stateResult = await ctx.runQuery(internal.humanization.queries.getHumanizationState, {
          workspaceId: wid(input.workspaceId),
          platform: input.platform,
        });
        const humanState = mapHumanState(stateResult as Record<string, unknown> | null, input.workspaceId, input.platform);

        let humanized = addHumanTexture(input.content, input.platform, humanState);

        if (input.contentType === "reply") {
          humanized = generateReplyDepthVariation(humanized, input.platform);
        }

        const selectedHook = selectHookType(humanState);

        await ctx.runMutation(internal.humanization.queries.updateHookType, {
          workspaceId: wid(input.workspaceId),
          platform: input.platform,
          hookType: selectedHook,
        });

        await ctx.runMutation(internal.humanization.queries.recordPostActivity, {
          workspaceId: wid(input.workspaceId),
          platform: input.platform,
          activityType: input.contentType === "reply" ? "reply" : "post",
          hookType: selectedHook,
        });

        return {
          success: true,
          originalContent: input.content,
          humanizedContent: humanized,
          hookType: selectedHook,
          platform: input.platform,
        };
      } catch (error) {
        console.error(`[humanizeContent] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          content: input.content,
        };
      }
    },
  }),

  // ─── Calculate Optimal Post Time ───
  getOptimalPostTime: createTool({
    description: "Calculate the optimal time to post on a platform based on humanization patterns. Returns a unix timestamp with built-in jitter for organic feel.",
    inputSchema: z.object({
      platform: z.string().describe("Target platform (x, linkedin, instagram, email)"),
      workspaceId: z.string().describe("Workspace ID"),
      timezone: z.optional(z.string()).describe("Timezone for scheduling (default: UTC)"),
    }),
    execute: async (ctx, input) => {
      try {
        const stateResult = await ctx.runQuery(internal.humanization.queries.getHumanizationState, {
          workspaceId: wid(input.workspaceId),
          platform: input.platform,
        });
        const humanState = mapHumanState(stateResult as Record<string, unknown> | null, input.workspaceId, input.platform);

        const optimalTime = calculateOptimalPostTime(
          input.platform,
          humanState,
          input.timezone ?? "UTC",
        );

        return {
          success: true,
          optimalTime,
          optimalTimeISO: new Date(optimalTime).toISOString(),
          platform: input.platform,
        };
      } catch (error) {
        console.error(`[getOptimalPostTime] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          platform: input.platform,
        };
      }
    },
  }),

  // ─── Publish Now ───
  publishPost: createTool({
    description: "Publish content immediately to a platform. Records humanization activity. Creates a published post record and updates draft status. Respects autonomy levels.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      draftId: z.string().describe("Content draft ID to publish"),
      platform: z.string().describe("Target platform: linkedin | x | instagram | blog | email"),
    }),
    execute: async (ctx, input) => {
      try {
        const autoApproval = await ctx.runQuery(internal.autonomy.queries.shouldAutoApprove, {
          workspaceId: wid(input.workspaceId),
          actionType: "social_post",
          riskLevel: input.platform === "linkedin" ? "medium" : "low",
        });

        if (!autoApproval.autoApprove) {
          return {
            success: true,
            published: false,
            reason: autoApproval.reason,
            suggestion: "Content requires human approval before publishing. Use enqueueForApproval instead.",
          };
        }

        const postId = await ctx.runMutation(internal.distribution.queries.publishNow, {
          workspaceId: wid(input.workspaceId),
          draftId: tid<"contentDrafts">(input.draftId),
          platform: input.platform,
        });

        // Log the publish event
        try {
          await ctx.runMutation(internal.memory.queries.logEpisode, {
            workspaceId: wid(input.workspaceId),
            podName: "distribution",
            eventType: "published",
            summary: `Published ${input.platform} post (draft: ${input.draftId})`,
            significance: 0.7,
            metadata: { platform: input.platform, draftId: input.draftId },
          });
        } catch (logError) {
          console.error(`[publishPost] Error logging publish event:`, logError);
        }

        // Record humanization activity (non-blocking)
        try {
          await ctx.runMutation(internal.humanization.queries.recordPostActivity, {
            workspaceId: wid(input.workspaceId),
            platform: input.platform,
            activityType: "post",
          });
        } catch (humanizeError) {
          console.error(`[publishPost] Error recording humanization activity:`, humanizeError);
        }

        return { success: true, published: true, postId, platform: input.platform };
      } catch (error) {
        console.error(`[publishPost] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          draftId: input.draftId,
          platform: input.platform,
        };
      }
    },
  }),

  // ─── Schedule Post ───
  schedulePost: createTool({
    description: "Schedule content for future publishing with jitter (random delay) for humanization. Enforces active hours and daily caps. Pass 0 as scheduledAt to auto-calculate optimal time.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      draftId: z.string().describe("Content draft ID to schedule"),
      platform: z.string().describe("Target platform"),
      scheduledAt: z.number().describe("Unix timestamp for scheduled publishing time. Pass 0 to auto-calculate optimal time."),
      jitterMinutes: z.optional(z.number()).describe("Random jitter 0-15 min. Default: auto (5-15)"),
    }),
    execute: async (ctx, input) => {
      try {
        let scheduledAt = input.scheduledAt;

        // Auto-calculate optimal time using humanization engine
        if (scheduledAt === 0) {
          const stateResult = await ctx.runQuery(internal.humanization.queries.getHumanizationState, {
            workspaceId: wid(input.workspaceId),
            platform: input.platform,
          });
          const humanState = mapHumanState(stateResult as Record<string, unknown> | null, input.workspaceId, input.platform);
          scheduledAt = calculateOptimalPostTime(input.platform, humanState, "UTC");
        }

        const postId = await ctx.runMutation(internal.distribution.queries.schedulePost, {
          workspaceId: wid(input.workspaceId),
          draftId: tid<"contentDrafts">(input.draftId),
          platform: input.platform,
          scheduledAt,
          jitterMinutes: input.jitterMinutes,
        });
        return { success: true, scheduled: true, postId, platform: input.platform, scheduledAt };
      } catch (error) {
        console.error(`[schedulePost] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          draftId: input.draftId,
          platform: input.platform,
        };
      }
    },
  }),

  // ─── Reschedule ───
  reschedule: createTool({
    description: "Reschedule an already-scheduled post to a new time. Maintains jitter for humanization.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      scheduledPostId: z.string().describe("Scheduled post ID to reschedule"),
      newTime: z.number().describe("New Unix timestamp for publishing"),
    }),
    execute: async (ctx, input) => {
      try {
        // Deterministic jitter based on post ID hash for reproducibility
        const idString = input.scheduledPostId;
        let hash = 0;
        for (let i = 0; i < idString.length; i++) {
          hash = ((hash << 5) - hash + idString.charCodeAt(i)) | 0;
        }
        const jitter = (Math.abs(hash) % 11) + 5;
        const actualTime = input.newTime + (jitter * 60 * 1000);

        await ctx.runMutation(internal.distribution.queries.reschedulePost, {
          workspaceId: wid(input.workspaceId),
          postId: tid<"scheduledPosts">(input.scheduledPostId)!,
          newScheduledAt: actualTime,
        });

        return { success: true, rescheduled: true, newTime: actualTime, jitterMinutes: jitter };
      } catch (error) {
        console.error(`[reschedule] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          scheduledPostId: input.scheduledPostId,
        };
      }
    },
  }),

  // ─── Cross-Post ───
  crossPost: createTool({
    description: "Cross-post content to multiple platforms with per-platform adaptation. Respects each platform's constraints.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      draftId: z.string().describe("Content draft ID to cross-post"),
      platforms: z.array(z.string()).describe("Target platforms to post to"),
    }),
    execute: async (ctx, input) => {
      try {
        const results = [];
        for (const platform of input.platforms) {
          try {
            const autoApproval = await ctx.runQuery(internal.autonomy.queries.shouldAutoApprove, {
              workspaceId: wid(input.workspaceId),
              actionType: "social_post",
              riskLevel: "medium",
            });

            if (autoApproval.autoApprove) {
              const postId = await ctx.runMutation(internal.distribution.queries.publishNow, {
                workspaceId: wid(input.workspaceId),
                draftId: tid<"contentDrafts">(input.draftId),
                platform,
              });
              results.push({ platform, published: true, success: true, postId });
            } else {
              results.push({ platform, published: false, success: true, reason: autoApproval.reason });
            }
          } catch (platformError) {
            console.error(`[crossPost] Error for platform ${platform}:`, platformError);
            results.push({ platform, success: false, error: platformError instanceof Error ? platformError.message : String(platformError) });
          }
        }
        return { success: true, results };
      } catch (error) {
        console.error(`[crossPost] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          draftId: input.draftId,
        };
      }
    },
  }),

  // ─── Bulk Schedule ───
  bulkSchedule: createTool({
    description: "Bulk schedule multiple posts across platforms with jitter spacing. Enforces daily volume caps. Pass 0 as scheduledAt for auto-calculated optimal times.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      drafts: z.array(z.object({
        draftId: z.string(),
        platform: z.string(),
        scheduledAt: z.number().describe("Unix timestamp. Pass 0 for auto-calculated optimal time."),
      })).describe("Array of draft IDs, platforms, and scheduled times"),
    }),
    execute: async (ctx, input) => {
      try {
        const results = [];
        for (const draft of input.drafts) {
          try {
            let scheduledAt = draft.scheduledAt;

            if (scheduledAt === 0) {
              const stateResult = await ctx.runQuery(internal.humanization.queries.getHumanizationState, {
                workspaceId: wid(input.workspaceId),
                platform: draft.platform,
              });
              const humanState = mapHumanState(stateResult as Record<string, unknown> | null, input.workspaceId, draft.platform);
              scheduledAt = calculateOptimalPostTime(draft.platform, humanState, "UTC");
            }

            const postId = await ctx.runMutation(internal.distribution.queries.schedulePost, {
              workspaceId: wid(input.workspaceId),
              draftId: tid<"contentDrafts">(draft.draftId),
              platform: draft.platform,
              scheduledAt,
            });
            results.push({ draftId: draft.draftId, platform: draft.platform, success: true, scheduled: true, postId, scheduledAt });
          } catch (draftError) {
            console.error(`[bulkSchedule] Error scheduling draft ${draft.draftId}:`, draftError);
            results.push({ draftId: draft.draftId, platform: draft.platform, success: false, error: draftError instanceof Error ? draftError.message : String(draftError) });
          }
        }
        return { success: true, total: results.length, results };
      } catch (error) {
        console.error(`[bulkSchedule] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  // ─── Get Scheduled Posts ───
  getScheduledPosts: createTool({
    description: "Get all scheduled posts for a workspace.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
    }),
    execute: async (ctx, input) => {
      try {
        const posts = await ctx.runQuery(internal.distribution.queries.getScheduledPosts, {
          workspaceId: wid(input.workspaceId),
        });
        return { success: true, total: posts.length, posts };
      } catch (error) {
        console.error(`[getScheduledPosts] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),
};