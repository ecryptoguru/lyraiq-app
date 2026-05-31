import { action } from "../_generated/server";
import { v } from "convex/values";

const TELEGRAM_API = "https://api.telegram.org/bot";

export const sendNotification = action({
  args: {
    chatId: v.string(),
    message: v.string(),
    keyboard: v.optional(v.object({
      inline_keyboard: v.array(v.array(v.object({
        text: v.string(),
        callback_data: v.optional(v.string()),
        url: v.optional(v.string()),
      }))),
    })),
  },
  handler: async (_ctx, args) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      console.warn("TELEGRAM_BOT_TOKEN not set, skipping notification");
      return { success: false, error: "TELEGRAM_BOT_TOKEN not set" };
    }

    try {
      const response = await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: args.chatId,
          text: args.message,
          parse_mode: "Markdown",
          reply_markup: args.keyboard,
        }),
      });

      const result = await response.json();
      return { success: result.ok, error: result.ok ? undefined : result.description };
    } catch (error) {
      console.error("Telegram notification error:", error);
      return { success: false, error: String(error) };
    }
  },
});

export const sendApprovalRequest = action({
  args: {
    chatId: v.string(),
    podName: v.string(),
    platform: v.string(),
    contentPreview: v.string(),
    draftId: v.string(),
  },
  handler: async (_ctx, args) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return { success: false, error: "Token not set" };

    const message = `📝 *New Draft for Approval*\n\n` +
      `*Pod:* ${args.podName}\n` +
      `*Platform:* ${args.platform}\n\n` +
      `${args.contentPreview.substring(0, 200)}${args.contentPreview.length > 200 ? "..." : ""}\n\n` +
      `Reply to approve or reject.`;

    const keyboard = {
      inline_keyboard: [
        [
          { text: "✅ Approve", callback_data: `approve:${args.draftId}` },
          { text: "❌ Reject", callback_data: `reject:${args.draftId}` },
        ],
        [
          { text: "✏️ Edit", callback_data: `edit:${args.draftId}` },
        ],
      ],
    };

    try {
      const response = await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: args.chatId,
          text: message,
          parse_mode: "Markdown",
          reply_markup: keyboard,
        }),
      });

      const result = await response.json();
      return { success: result.ok, error: result.ok ? undefined : result.description };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  },
});

export const sendDailySummary = action({
  args: {
    chatId: v.string(),
    postsPublished: v.number(),
    draftsPending: v.number(),
    costUsed: v.string(),
  },
  handler: async (_ctx, args) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return { success: false, error: "Token not set" };

    const message = `📊 *Daily Summary*\n\n` +
      `📤 Posts published: ${args.postsPublished}\n` +
      `📝 Drafts pending: ${args.draftsPending}\n` +
      `💰 Budget used: ${args.costUsed}`;

    try {
      const response = await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: args.chatId,
          text: message,
          parse_mode: "Markdown",
        }),
      });

      const result = await response.json();
      return { success: result.ok };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  },
});

export const sendIncidentAlert = action({
  args: {
    chatId: v.string(),
    podName: v.string(),
    incidentType: v.string(),
    details: v.string(),
  },
  handler: async (_ctx, args) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return { success: false, error: "Token not set" };

    const message = `🚨 *Incident Alert*\n\n` +
      `*Pod:* ${args.podName}\n` +
      `*Type:* ${args.incidentType}\n\n` +
      `${args.details}`;

    try {
      const response = await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: args.chatId,
          text: message,
          parse_mode: "Markdown",
        }),
      });

      const result = await response.json();
      return { success: result.ok };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  },
});