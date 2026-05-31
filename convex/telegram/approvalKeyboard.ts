// ═══ TELEGRAM APPROVAL KEYBOARD ═══
// Generates inline keyboards for approval notifications
// and sends them via the Telegram Bot API.

import { action } from "../_generated/server";
import { v } from "convex/values";
import { approvalKeyboard } from "./keyboards";

const TELEGRAM_API = "https://api.telegram.org/bot";

// ═══ KEYBOARD GENERATORS ═══

/** Generate an inline keyboard for a single draft approval */
export function generateApprovalKeyboard(draftId: string) {
  return {
    inline_keyboard: [
      [
        { text: "✅ Approve", callback_data: `approve:${draftId}` },
        { text: "❌ Reject", callback_data: `reject:${draftId}` },
      ],
      [
        { text: "✏️ Request Edit", callback_data: `edit:${draftId}` },
      ],
    ],
  };
}

/** Generate an inline keyboard for batch approval of up to 5 drafts */
export function generateBatchApprovalKeyboard(draftIds: string[]) {
  const rows: { text: string; callback_data: string }[][] = [];

  for (const id of draftIds.slice(0, 5)) {
    rows.push([
      { text: `✅ ${id.substring(0, 8)}...`, callback_data: `approve:${id}` },
      { text: `❌ ${id.substring(0, 8)}...`, callback_data: `reject:${id}` },
    ]);
  }

  if (draftIds.length > 1) {
    rows.push([
      { text: `✅ Approve All (${Math.min(draftIds.length, 5)})`, callback_data: `approve_all:${draftIds.slice(0, 5).join(",")}` },
    ]);
  }

  return { inline_keyboard: rows };
}

// ═══ NOTIFICATION ACTIONS ═══

/** Format and send an approval notification to a Telegram chat */
export const sendApprovalNotification = action({
  args: {
    chatId: v.string(),
    podName: v.string(),
    platform: v.string(),
    contentPreview: v.string(),
    draftId: v.string(),
    priority: v.optional(v.string()),
    qualityMetrics: v.optional(v.object({
      brandScore: v.optional(v.number()),
      complianceScore: v.optional(v.number()),
      readabilityScore: v.optional(v.number()),
      overallScore: v.optional(v.number()),
    })),
  },
  handler: async (_ctx, args) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      console.warn("TELEGRAM_BOT_TOKEN not set, skipping approval notification");
      return { success: false, error: "TELEGRAM_BOT_TOKEN not set" };
    }

    const priorityEmoji =
      args.priority === "high" ? "🔴" :
      args.priority === "medium" ? "🟡" : "🟢";

    const truncated = args.contentPreview.length > 4000
      ? args.contentPreview.substring(0, 3997) + "..."
      : args.contentPreview;

    let message = `${priorityEmoji} *New Approval Request*\n\n`;
    message += `*Pod:* ${args.podName}\n`;
    message += `*Platform:* ${args.platform}\n`;

    if (args.qualityMetrics) {
      const m = args.qualityMetrics;
      const scores: string[] = [];
      if (m.overallScore !== undefined) scores.push(`Overall: ${m.overallScore}/100`);
      if (m.complianceScore !== undefined) scores.push(`Compliance: ${m.complianceScore}/100`);
      if (m.brandScore !== undefined) scores.push(`Brand: ${m.brandScore}/100`);
      if (m.readabilityScore !== undefined) scores.push(`Readability: ${m.readabilityScore}/100`);
      if (scores.length > 0) {
        message += `*Scores:* ${scores.join(" | ")}\n`;
      }
    }

    message += `\n${truncated}`;

    const keyboard = approvalKeyboard(args.draftId);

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
      if (!result.ok) {
        console.error("Telegram approval notification failed:", result.description);
        return { success: false, error: result.description };
      }
      return { success: true, messageId: result.result.message_id };
    } catch (error) {
      console.error("Telegram approval notification error:", error);
      return { success: false, error: String(error) };
    }
  },
});

/** Send a batch approval notification with summary of multiple drafts */
export const sendBatchApprovalNotification = action({
  args: {
    chatId: v.string(),
    drafts: v.array(v.object({
      podName: v.string(),
      platform: v.string(),
      contentPreview: v.string(),
      draftId: v.string(),
      priority: v.optional(v.string()),
    })),
  },
  handler: async (_ctx, args) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      return { success: false, error: "TELEGRAM_BOT_TOKEN not set" };
    }

    let message = `📋 *Batch Approval Request* (${args.drafts.length} items)\n\n`;
    const draftIds: string[] = [];

    for (const draft of args.drafts.slice(0, 10)) {
      const emoji =
        draft.priority === "high" ? "🔴" :
        draft.priority === "medium" ? "🟡" : "🟢";
      const preview = draft.contentPreview.substring(0, 80);
      message += `${emoji} *${draft.podName}* (${draft.platform})\n> ${preview}...\n\n`;
      draftIds.push(draft.draftId);
    }

    if (args.drafts.length > 10) {
      message += `...and ${args.drafts.length - 10} more\n`;
    }

    const keyboard = generateBatchApprovalKeyboard(draftIds);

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