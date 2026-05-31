// ═══ PLATFORM PLUGIN TYPES ═══
// Core interfaces for the LyraIQ multi-platform publishing system.
// Each platform adapter implements PlatformPlugin to provide publish, poll, and schedule.

import { Id } from "../_generated/dataModel";

/** Supported platform identifiers */
export type Platform =
  | "linkedin"
  | "x"
  | "instagram"
  | "youtube"
  | "substack"
  | "medium"
  | "tiktok"
  | "reddit"
  | "quora"
  | "producthunt"
  | "telegram";

/** Media attachment for a post */
export interface Media {
  url: string;
  type: "image" | "video" | "gif" | "carousel";
  altText?: string;
}

/** OAuth credentials for platform API access */
export interface OAuthToken {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  platformUserId?: string;
  platformAccountId?: string;
}

/** Result of a publish operation */
export interface PublishResult {
  success: boolean;
  platformPostId: string;
  platformUrl?: string;
  publishedAt: number;
  error?: string;
}

/** A mention/interaction retrieved from a platform */
export interface Mention {
  id: string;
  platform: Platform;
  author: string;
  content: string;
  timestamp: number;
  type: "mention" | "reply" | "comment" | "dm" | "reaction";
  postUrl?: string;
}

/** Result of a schedule operation */
export interface ScheduleResult {
  success: boolean;
  scheduledPostId: Id<"scheduledPosts">;
  scheduledAt: number;
  error?: string;
}

/** Platform-specific constraints */
export interface PlatformConstraints {
  maxLength: number;
  mediaLimit: number;
  hashtagLimit: number;
  supportedMediaTypes: Media["type"][];
  allowsLinks: boolean;
  allowsMentions: boolean;
}

/**
 * PlatformPlugin — The core interface every platform adapter must implement.
 *
 * Each method receives the necessary credentials and content, calls the
 * platform API (or simulates it for mocks), and persists results to the
 * Convex database.
 */
export interface PlatformPlugin {
  /** Human-readable name, e.g. "LinkedIn" */
  name: string;

  /** Machine-readable platform identifier */
  platform: Platform;

  /** Platform-specific content and media constraints */
  constraints: PlatformConstraints;

  /**
   * Publish content immediately to the platform.
   * Writes to `publishedPosts` table and updates draft status.
   */
  publish: (
    ctx: ActionCtx,
    args: PublishArgs,
  ) => Promise<PublishResult>;

  /**
   * Poll for mentions/interactions since a given timestamp.
   * Returns an array of new mentions.
   */
  pollMentions: (
    ctx: ActionCtx,
    args: PollMentionsArgs,
  ) => Promise<Mention[]>;

  /**
   * Schedule content for future publishing.
   * Writes to `scheduledPosts` table.
   */
  schedule: (
    ctx: ActionCtx,
    args: ScheduleArgs,
  ) => Promise<ScheduleResult>;
}

/** Arguments for publish action */
export interface PublishArgs {
  workspaceId: Id<"workspaces">;
  draftId: Id<"contentDrafts">;
  content: string;
  media: Media[];
  creds: OAuthToken;
}

/** Arguments for pollMentions action */
export interface PollMentionsArgs {
  workspaceId: Id<"workspaces">;
  creds: OAuthToken;
  since: number;
}

/** Arguments for schedule action */
export interface ScheduleArgs {
  workspaceId: Id<"workspaces">;
  draftId: Id<"contentDrafts">;
  content: string;
  media: Media[];
  scheduledAt: number;
  creds: OAuthToken;
}

/** ActionCtx type — imported from generated server types */
export type ActionCtx = import("../_generated/server").ActionCtx;