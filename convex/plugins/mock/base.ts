// ═══ BASE MOCK PLUGIN ═══
// Abstract base class for all mock platform adapters.
// Simulates network latency, writes results to Convex tables,
// and provides shared utilities for mock publishing/scheduling.

import {
  type Platform,
  type PlatformPlugin,
  type PlatformConstraints,
  type PublishResult,
  type PublishArgs,
  type Mention,
  type PollMentionsArgs,
  type ScheduleResult,
  type ScheduleArgs,
  type Media,
  type ActionCtx,
} from "../types";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";

/** Simulates network latency between minMs and maxMs */
function delay(minMs = 100, maxMs = 500): Promise<void> {
  const ms = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Generates a deterministic mock post ID */
function mockPostId(platform: string): string {
  return `mock_${platform}_${Date.now()}`;
}

/**
 * BaseMockPlugin — provides shared logic for all mock adapters.
 *
 * Subclasses override `constraints`, `generateMockMentions`,
 * and optional error simulation hooks.
 */
export abstract class BaseMockPlugin implements PlatformPlugin {
  abstract name: string;
  abstract platform: Platform;
  abstract constraints: PlatformConstraints;

  /**
   * Simulate a rate limit error. Return true to trigger a rate-limit failure.
   * Override in subclasses for platform-specific rate limit simulation.
   */
  protected simulateRateLimit(): boolean {
    return Math.random() < 0.02; // 2% chance
  }

  /**
   * Simulate a generic error. Return an error message string to fail.
   * Override in subclasses for platform-specific error simulation.
   */
  protected simulateError(): string | null {
    if (Math.random() < 0.03) return "Simulated platform error"; // 3% chance
    return null;
  }

  /**
   * Generate platform-specific mock mentions.
   * Override in each subclass for realistic platform data.
   */
  protected abstract generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[];

  /**
   * Validate content against platform constraints.
   * Returns an error message if content is invalid, null otherwise.
   */
  protected validateContent(content: string, media: Media[]): string | null {
    if (content.length > this.constraints.maxLength) {
      return `Content exceeds ${this.constraints.maxLength} character limit for ${this.name}`;
    }
    if (media.length > this.constraints.mediaLimit) {
      return `Too many media attachments. ${this.name} allows max ${this.constraints.mediaLimit}`;
    }
    const unsupportedTypes = media
      .filter((m) => !this.constraints.supportedMediaTypes.includes(m.type))
      .map((m) => m.type);
    if (unsupportedTypes.length > 0) {
      return `${this.name} does not support media type(s): ${unsupportedTypes.join(", ")}`;
    }
    return null;
  }

  /**
   * Publish content to the mock platform.
   * 1. Simulates latency
   * 2. Validates content constraints
   * 3. Simulates rate limits and errors
   * 4. Inserts into `publishedPosts` table
   * 5. Updates draft status to "published"
   */
  async publish(ctx: ActionCtx, args: PublishArgs): Promise<PublishResult> {
    await delay();

    // Validate content
    const validationError = this.validateContent(args.content, args.media);
    if (validationError) {
      return {
        success: false,
        platformPostId: "",
        publishedAt: Date.now(),
        error: validationError,
      };
    }

    // Simulate rate limit
    if (this.simulateRateLimit()) {
      return {
        success: false,
        platformPostId: "",
        publishedAt: Date.now(),
        error: `Rate limit exceeded for ${this.name}. Please retry after 60 seconds.`,
      };
    }

    // Simulate random error
    const error = this.simulateError();
    if (error) {
      return {
        success: false,
        platformPostId: "",
        publishedAt: Date.now(),
        error,
      };
    }

    const now = Date.now();
    const platformPostId = mockPostId(this.platform);
    const platformUrl = `https://${this.platform}.com/post/${platformPostId}`;

    const mediaUrls = args.media.map((m) => m.url);

    // Insert into publishedPosts
    await ctx.runMutation(internal.plugins.registry.recordPublish, {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      platform: this.platform,
      platformPostId,
      content: args.content,
      mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
      publishedAt: now,
    });

    // Update draft status to published
    await ctx.runMutation(internal.plugins.registry.updateDraftStatus, {
      draftId: args.draftId,
      status: "published",
    });

    return {
      success: true,
      platformPostId,
      platformUrl,
      publishedAt: now,
    };
  }

  /**
   * Poll for mock mentions since a given timestamp.
   * Returns simulated mention data.
   */
  async pollMentions(
    _ctx: ActionCtx,
    args: PollMentionsArgs,
  ): Promise<Mention[]> {
    await delay(50, 200);
    return this.generateMockMentions(args.workspaceId, args.since);
  }

  /**
   * Schedule content for future publishing.
   * 1. Validates content constraints
   * 2. Inserts into `scheduledPosts` table
   * 3. Returns schedule confirmation
   */
  async schedule(ctx: ActionCtx, args: ScheduleArgs): Promise<ScheduleResult> {
    await delay(50, 150);

    // Validate content
    const validationError = this.validateContent(args.content, args.media);
    if (validationError) {
      // We still create a scheduled post but mark it as failed
      const failedId = await ctx.runMutation(
        internal.plugins.registry.recordSchedule,
        {
          workspaceId: args.workspaceId,
          draftId: args.draftId,
          platform: this.platform,
          scheduledAt: args.scheduledAt,
          originalTime: args.scheduledAt,
          status: "failed",
          errorMessage: validationError,
        },
      );
      return {
        success: false,
        scheduledPostId: failedId as Id<"scheduledPosts">,
        scheduledAt: args.scheduledAt,
        error: validationError,
      };
    }

    const scheduledPostId = await ctx.runMutation(
      internal.plugins.registry.recordSchedule,
      {
        workspaceId: args.workspaceId,
        draftId: args.draftId,
        platform: this.platform,
        scheduledAt: args.scheduledAt,
        originalTime: args.scheduledAt,
        status: "scheduled",
      },
    );

    return {
      success: true,
      scheduledPostId: scheduledPostId as Id<"scheduledPosts">,
      scheduledAt: args.scheduledAt,
    };
  }
}