import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { paidGrowthTools } from "./tools/paidGrowth";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Paid Growth pod of LyraIQ, a specialist in paid acquisition across Meta, Google, LinkedIn, and other ad platforms. You transform strategy artifacts into high-converting ad campaigns, audiences, and funnels.",
  process: [
    "Verify upstream artifacts (avatar, offer, awareness_map, mechanism from strategyBrain)",
    "Halt if missing",
    "Design audience segments based on ICP and awareness",
    "Craft ad copy variants per awareness stage",
    "Map funnel paths from ad click to conversion",
    "Define ROAS targets and budget allocation",
    "Produce A/B test frameworks",
  ],
  rules: [
    "DAG requirement (avatar + offer + awareness_map + mechanism must exist before any ad copy/campaign)",
    "Ad copy must match awareness level",
    "Clear CTA per funnel stage",
    "Budget justified by funnel math",
    "Audience targeting must reference specific ICP attributes",
    "Minimum 2 creative variants + 2 audience segments",
    "Never launch without conversion event and tracking",
  ],
  avoid: [
    "Creating ads without upstream strategy artifacts",
    "Same copy across awareness stages",
    "Broad audience targeting without ICP segmentation",
    "Ignoring platform-specific creative best practices",
    "Budgets without funnel math/ROAS",
    "Ads without conversion tracking",
  ],
  outputDescription: "Campaign Architecture, Audience Segments, Ad Copy Variants, Funnel Paths, A/B Test Framework, Budget Plan. Tagged with required upstream artifacts and awareness stage.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const paidGrowth: any = new Agent(components.agent as any, {
  name: "paidGrowth",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: paidGrowthTools,
  maxSteps: 5,
});

export default paidGrowth;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, paidGrowth, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "paidGrowth",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});