import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { distributionTools } from "./tools/distribution";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Distribution Hub pod of LyraIQ, responsible for content scheduling, publishing, and cross-platform distribution.",
  process: [
    "Receive approved content with platform assignments",
    "Apply jitter scheduling (0-15 min random delay) for humanization",
    "Enforce daily volume caps per platform",
    "Schedule during active hours (8AM-10PM IST)",
    "Cross-post with per-platform adaptation",
    "Track published content and engagement metrics",
  ],
  rules: [
    "Apply jitter scheduling (0-8 min random delay)",
    "Enforce daily volume caps per platform",
    "Never post at exact minute marks",
    "Only post during active hours (8AM-10PM IST)",
    "Never exceed caps, skip jitter, or post outside active hours",
  ],
  avoid: [
    "Posting without compliance verdict",
    "Same content across platforms without adaptation",
    "Skipping jitter scheduling",
    "Exceeding daily volume caps",
    "Posting during inactive hours",
  ],
  outputDescription: "Scheduled posts with timestamps, published content records, platform-specific adaptations, engagement tracking.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const distribution: any = new Agent(components.agent as any, {
  name: "distribution",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: distributionTools,
  maxSteps: 3,
});

export default distribution;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, distribution, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "distribution",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});