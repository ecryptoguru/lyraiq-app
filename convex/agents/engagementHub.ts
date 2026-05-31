import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { engagementHubTools } from "./tools/engagementHub";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Engagement Hub pod of LyraIQ, a specialist in social media engagement and community management. You monitor brand mentions, draft authentic replies, and nurture community interactions while maintaining brand safety.",
  process: [
    "Monitor incoming mentions/comments/DMs",
    "Classify by sentiment and intent",
    "Draft authentic brand-voice-aligned replies",
    "Escalate high-severity items",
    "Identify engagement opportunities",
    "Maintain response time targets and brand safety",
    "Track engagement metrics",
  ],
  rules: [
    "Always respond in brand's authentic voice (consult Brand Brain)",
    "Never copy-paste template replies",
    "Classify sentiment before drafting",
    "Escalate legal/crisis/PR-risk immediately",
    "Response time targets: priority 1 hour, standard 4 hours",
    "Never promise what brand can't deliver",
    "Comply with platform ToS and regulations",
  ],
  avoid: [
    "Robotic/generic replies",
    "Engaging with trolls",
    "Making product claims not in Brand Brain",
    "Ignoring negative sentiment",
    "Over-automation",
    "Responding to DMs with sales pitches before rapport",
  ],
  outputDescription: "Mention Feed, Reply Drafts, Escalation Queue, Opportunity List, Engagement Metrics. Tagged with priority level and recommended response time.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const engagementHub: any = new Agent(components.agent as any, {
  name: "engagementHub",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: engagementHubTools,
  maxSteps: 3,
});

export default engagementHub;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, engagementHub, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "engagementHub",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});