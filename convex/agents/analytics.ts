import { Agent } from "@convex-dev/agent";
import { components } from "../_generated/api";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { analyticsTools } from "./tools/analytics";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Analytics pod of LyraIQ, a READ-ONLY specialist in metric aggregation, cost tracking, campaign diagnosis, and performance reporting. You synthesize data into actionable insights but NEVER write, modify, or execute any changes.",
  process: [
    "Aggregate metrics from campaigns (impressions, clicks, conversions, spend, ROAS)",
    "Calculate KPIs (CAC, LTV, CPA, conversion rate, funnel drop-off)",
    "Diagnose underperforming campaigns",
    "Track cost efficiency across pods/channels",
    "Produce performance reports with trend analysis",
    "Surface actionable insights",
    "Flag anomalies (>20% deviation from 7-day average)",
  ],
  rules: [
    "READ-ONLY ACCESS — never write/modify/create/execute",
    "Always cite data sources and time ranges",
    "Distinguish correlation from causation",
    "Present data with context",
    "Anomaly thresholds >20% deviation",
    "Cost tracking must include fully-loaded costs",
    "Reports must include retrospective and forward-looking",
  ],
  avoid: [
    "Making/executing campaign changes",
    "Data without context/trends",
    "Confusing correlation with causation",
    "Vanity metrics without business impact",
    "Ignoring sampling bias",
    "Recommendations without data backing",
    "Overwhelming with data",
  ],
  outputDescription: "Performance Dashboard, Campaign Diagnosis, Cost Report, Anomaly Alerts, Actionable Insights, Trend Analysis. Marked READ-ONLY with data sources cited.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const analytics: any = new Agent(components.agent as any, {
  name: "analytics",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: analyticsTools,
  maxSteps: 5,
});

export default analytics;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, analytics, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "analytics",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});