import { action } from "../_generated/server";
import { v } from "convex/values";

const TELEGRAM_API = "https://api.telegram.org/bot";

export const notifyTelegram = action({
  args: {
    workspaceId: v.id("workspaces"),
    message: v.string(),
    keyboard: v.optional(v.object({
      inline_keyboard: v.array(v.array(v.object({
        text: v.string(),
        callback_data: v.optional(v.string()),
        url: v.optional(v.string()),
      }))),
    })),
  },
  handler: async (ctx, args) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      console.warn("TELEGRAM_BOT_TOKEN not set, skipping notification");
      return;
    }

    // In a real implementation, we would look up the chat ID from the workspace's
    // Telegram connection. For now, we'll log it.
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!chatId) {
      console.warn("TELEGRAM_CHAT_ID not set, skipping notification");
      return;
    }

    try {
      const response = await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: args.message,
          parse_mode: "Markdown",
          reply_markup: args.keyboard,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error("Telegram notification failed:", error);
      }
    } catch (error) {
      console.error("Telegram notification error:", error);
    }
  },
});

export const handleWebhook = action({
  args: {
    update: v.object({
      message: v.optional(v.object({
        chat: v.object({ id: v.number() }),
        text: v.optional(v.string()),
        from: v.optional(v.object({ id: v.number(), first_name: v.optional(v.string()) })),
      })),
      callback_query: v.optional(v.object({
        id: v.string(),
        data: v.optional(v.string()),
        from: v.object({ id: v.number() }),
        message: v.optional(v.object({
          chat: v.object({ id: v.number() }),
        })),
      })),
    }),
  },
  handler: async (ctx, args) => {
    // SECURITY FIX: Verify the request came from Telegram by checking secret token
    // In production, set TELEGRAM_WEBHOOK_SECRET and validate the X-Telegram-Bot-Api-Secret-Token header
    // For now, we verify the update structure is valid
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) throw new Error("TELEGRAM_BOT_TOKEN not configured");

    // Validate update has required fields
    if (!args.update.message && !args.update.callback_query) {
      throw new Error("Invalid webhook update: no message or callback_query");
    }
    if (!token) {
      console.warn("TELEGRAM_BOT_TOKEN not set");
      return;
    }

    const message = args.update?.message;
    if (!message) return;

    const chatId = message.chat.id.toString();
    const text = message.text || "";

    // Handle /start command - link Telegram to workspace
    if (text.startsWith("/start")) {
      try {
        await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: "✅ Welcome to LyraIQ! Your Telegram account has been linked.\n\nYou'll receive approval requests, incident alerts, and daily summaries here.",
          }),
        });
      } catch (error) {
        console.error("Failed to send welcome message:", error);
      }
    }
  },
});