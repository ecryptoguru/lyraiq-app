import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
} from "./shared";

// ═══════════════════════════════════════════════════
// ENGAGEMENT HUB — Social Monitoring & Reply Tools
// ═══════════════════════════════════════════════════

export const engagementHubTools = {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,

  mentionsMonitor: createTool({
    description: "Monitor social mentions across platforms. Returns structured mention data with sentiment classification.",
    inputSchema: z.object({
      workspaceId: z.string(),
      platform: z.enum(["linkedin", "x", "instagram", "youtube", "reddit"]).describe("Platform to monitor"),
      timeframe: z.enum(["24h", "7d", "30d"]).describe("Time window for mentions"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          platform: input.platform,
          timeframe: input.timeframe,
          note: "Real platform integration pending (Phase 5+). Agent should process mentions from webhook data and classify sentiment.",
          classification: ["positive", "neutral", "negative", "question", "complaint", "praise"],
          priorityLevels: ["urgent", "high", "medium", "low"],
        };
      } catch (error) {
        console.error(`[mentionsMonitor] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  dmResponder: createTool({
    description: "Draft responses to direct messages. Matches brand voice and awareness level.",
    inputSchema: z.object({
      message: z.string().describe("The incoming DM content"),
      platform: z.string().describe("Platform where DM was received"),
      senderContext: z.optional(z.string()).describe("What we know about the sender"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          originalMessage: input.message,
          platform: input.platform,
          responseGuidelines: "Agent should draft a brand-voice-aligned response. Must be authentic, not template-like. Escalate if legal/crisis/PR risk.",
          escalationCriteria: ["legal threats", "PR crisis", "offensive content", "refund demands over $X"],
          note: "All DMs require approval before sending in supervised mode.",
        };
      } catch (error) {
        console.error(`[dmResponder] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  commentManager: createTool({
    description: "Manage and respond to comments. Classifies by sentiment and priority.",
    inputSchema: z.object({
      commentContent: z.string().describe("The comment text"),
      platform: z.string().describe("Platform where comment appeared"),
      postContext: z.optional(z.string()).describe("What the original post was about"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          comment: input.commentContent,
          platform: input.platform,
          classification: "Agent should classify: positive, neutral, negative, question, spam",
          responseStrategy: "Agent should draft an authentic, brand-voice-aligned reply",
          escalationTriggers: ["Defamatory content", "Legal threats", "Data breach mentions", "Competitor attacks"],
        };
      } catch (error) {
        console.error(`[commentManager] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  replyDrafter: createTool({
    description: "Draft replies to mentions and comments. Produces brand-aligned, authentic responses.",
    inputSchema: z.object({
      mentionContent: z.string().describe("The mention or comment to reply to"),
      platform: z.string().describe("Platform"),
      tone: z.enum(["professional", "friendly", "witty", "empathetic", "authoritative"]).describe("Tone to match"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          draftResponses: "Agent should provide 2-3 reply variants at different lengths",
          brandAlignment: "Every reply must pass brand voice check before sending",
          platformConstraints: {
            twitter: "280 characters max",
            linkedin: "Professional tone, longer replies OK",
            instagram: "Conversational, emoji-appropriate",
          }[input.platform] ?? "Platform-appropriate length and tone",
        };
      } catch (error) {
        console.error(`[replyDrafter] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  communityEngager: createTool({
    description: "Proactive community engagement actions. Identifies opportunities for authentic interaction.",
    inputSchema: z.object({
      workspaceId: z.string(),
      platform: z.string(),
      topic: z.string().describe("Topic or keyword to engage around"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          platform: input.platform,
          topic: input.topic,
          engagementTypes: ["comment on industry posts", "answer questions in groups", "share relevant insights", "acknowledge mentions"],
          rules: [
            "Never spray-and-pray — every interaction must be relevant",
            "Add genuine value — no generic comments",
            "Respond within SLA (1hr priority, 4hr standard)",
            "Escalate negative/crisis items immediately",
          ],
          note: "Agent should generate 3-5 specific engagement actions for the given topic.",
        };
      } catch (error) {
        console.error(`[communityEngager] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};