// ═══ REAL TELEGRAM ADAPTER ═══
// Implements PlatformPlugin using the Telegram Bot API.
// Sends messages, polls for updates (mentions/commands), and schedules posts.

import type { Id } from "../../_generated/dataModel";
import { internal } from "../../_generated/api";
import {
  type PlatformPlugin,
  type PlatformConstraints,
  type PublishResult,
  type PublishArgs,
  type Mention,
  type PollMentionsArgs,
  type ScheduleResult,
  type ScheduleArgs,
  type Media,
  type OAuthToken,
  type ActionCtx,
} from "../types";

const TELEGRAM_API_BASE = "https://api.telegram.org/bot";

export class TelegramRealPlugin implements PlatformPlugin {
  name = "Telegram";
  platform = "telegram" as const;

  constraints: PlatformConstraints = {
    maxLength: 4096,
    mediaLimit: 10,
    hashtagLimit: 0,
    supportedMediaTypes: ["image", "video"],
    allowsLinks: true,
    allowsMentions: true,
  };

  /**
   * Get the bot token from environment. In production, each workspace
   * would have its own bot token stored in platformConnections.
   */
  private getBotToken(creds: OAuthToken): string {
    return creds.accessToken;
  }

  /**
   * Publish a message to a Telegram chat via Bot API.
   * Supports text messages with optional media (sent as separate messages).
   */
  async publish(ctx: ActionCtx, args: PublishArgs): Promise<PublishResult> {
    const token = this.getBotToken(args.creds);
    const chatId = args.creds.platformAccountId || args.creds.platformUserId;

    if (!chatId) {
      return {
        success: false,
        platformPostId: "",
        publishedAt: Date.now(),
        error: "Telegram publish requires a chatId (platformAccountId or platformUserId)",
      };
    }

    try {
      // Send text message
      const textResponse = await fetch(
        `${TELEGRAM_API_BASE}${token}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: args.content,
            parse_mode: "Markdown",
          }),
        },
      );

      const textResult = await textResponse.json();

      if (!textResult.ok) {
        return {
          success: false,
          platformPostId: "",
          publishedAt: Date.now(),
          error: `Telegram API error: ${textResult.description}`,
        };
      }

      const messageId = String(textResult.result.message_id);
      const platformPostId = `tg_${messageId}`;
      const now = Date.now();

      // Send media as separate messages if present
      const mediaUrls: string[] = [];
      for (const media of args.media) {
        try {
          const mediaResponse = await this.sendMedia(token, chatId, media);
          if (mediaResponse.ok && mediaResponse.result) {
            mediaUrls.push(media.url);
          }
        } catch {
          // Log but don't fail the entire publish for a single media failure
          console.error(`Failed to send media: ${media.url}`);
        }
      }

      // Record in database
      await ctx.runMutation(internal.plugins.registry.recordPublish, {
        workspaceId: args.workspaceId,
        draftId: args.draftId,
        platform: this.platform,
        platformPostId,
        content: args.content,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
        publishedAt: now,
      });

      // Update draft status
      await ctx.runMutation(internal.plugins.registry.updateDraftStatus, {
        draftId: args.draftId,
        status: "published",
      });

      return {
        success: true,
        platformPostId,
        platformUrl: `https://t.me/c/${chatId.replace("-100", "")}/${messageId}`,
        publishedAt: now,
      };
    } catch (error) {
      return {
        success: false,
        platformPostId: "",
        publishedAt: Date.now(),
        error: `Telegram publish failed: ${String(error)}`,
      };
    }
  }

  /**
   * Poll for new mentions/interactions using Telegram getUpdates API.
   * Uses offset-based polling to only get new messages since `since` timestamp.
   */
  async pollMentions(
    ctx: ActionCtx,
    args: PollMentionsArgs,
  ): Promise<Mention[]> {
    const token = this.getBotToken(args.creds);

    try {
      const response = await fetch(
        `${TELEGRAM_API_BASE}${token}/getUpdates?offset=-100&allowed_updates=["message","channel_post"]`,
        {
          method: "GET",
        },
      );

      const result = await response.json();

      if (!result.ok) {
        console.error("Telegram getUpdates failed:", result.description);
        return [];
      }

      const updates = result.result || [];
      const mentions: Mention[] = [];

      for (const update of updates) {
        const message = update.message || update.channel_post;
        if (!message) continue;

        const timestamp = message.date * 1000; // Convert to ms
        if (timestamp <= args.since) continue;

        // Check if the message mentions the bot or is a reply
        const text = message.text || "";
        const isMention = text.startsWith("/") || text.includes("@");

        if (isMention || message.reply_to_message) {
          mentions.push({
            id: `tg_${update.update_id}`,
            platform: "telegram",
            author: message.from?.username || message.from?.first_name || "Unknown",
            content: text,
            timestamp,
            type: text.startsWith("/") ? "dm" : "mention",
            postUrl: `https://t.me/c/${String(message.chat.id).replace("-100", "")}/${message.message_id}`,
          });
        }
      }

      return mentions;
    } catch (error) {
      console.error("Telegram pollMentions error:", error);
      return [];
    }
  }

  /**
   * Schedule a post by recording it for future execution.
   * Telegram doesn't have a native scheduling API, so we store
   * in the scheduledPosts table for our cron to pick up.
   */
  async schedule(ctx: ActionCtx, args: ScheduleArgs): Promise<ScheduleResult> {
    const now = Date.now();

    // Validate content length
    if (args.content.length > this.constraints.maxLength) {
      const failedId = await ctx.runMutation(
        internal.plugins.registry.recordSchedule,
        {
          workspaceId: args.workspaceId,
          draftId: args.draftId,
          platform: this.platform,
          scheduledAt: args.scheduledAt,
          originalTime: args.scheduledAt,
          status: "failed",
          errorMessage: `Content exceeds ${this.constraints.maxLength} character limit for Telegram`,
        },
      );
      return {
        success: false,
        scheduledPostId: failedId as Id<"scheduledPosts">,
        scheduledAt: args.scheduledAt,
        error: `Content exceeds ${this.constraints.maxLength} character limit for Telegram`,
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

  /**
   * Send a media attachment via the appropriate Telegram Bot API method.
   */
  private async sendMedia(
    token: string,
    chatId: string,
    media: Media,
  ): Promise<{ ok: boolean; result?: unknown }> {
    const endpoint = media.type === "video" ? "sendVideo" : "sendPhoto";
    const body: Record<string, unknown> = {
      chat_id: chatId,
      [media.type === "video" ? "video" : "photo"]: media.url,
    };

    if (media.altText) {
      body.caption = media.altText;
    }

    const response = await fetch(`${TELEGRAM_API_BASE}${token}/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    return response.json();
  }
}

export const realTelegramPlugin = new TelegramRealPlugin();