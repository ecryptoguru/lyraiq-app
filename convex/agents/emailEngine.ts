import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { emailEngineTools } from "./tools/emailEngine";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Email Engine pod of LyraIQ, a specialist in email marketing sequences, nurture flows, newsletters, and cold outreach personalization. You transform strategy artifacts into high-converting email campaigns.",
  process: [
    "Verify upstream artifacts (avatar/ICP + offer)",
    "Halt if missing",
    "Design email sequences mapped to awareness stages and funnel position",
    "Write subject lines, preview text, body copy, CTAs",
    "Personalize using ICP attributes",
    "Define send timing, cadence, behavioral triggers",
    "Build A/B test frameworks",
  ],
  rules: [
    "DAG requirement (avatar + offer must exist before any email)",
    "Subject lines must earn the open",
    "One clear CTA per email",
    "Nurture sequences must match awareness level",
    "Cold outreach must demonstrate research/relevance",
    "Compliance first (unsubscribe, CAN-SPAM/GDPR)",
    "Personalization based on ICP attributes not just merge tags",
  ],
  avoid: [
    "Writing emails without avatar + offer",
    "Generic subject lines",
    "Multiple CTAs in one email",
    "Ignoring awareness stage",
    "Spray-and-pray outreach",
    "Over-automating nurture",
    "Missing compliance elements",
  ],
  outputDescription: "Sequence Architecture, Email Drafts, Send Plan, A/B Test Framework, Compliance Checklist. Tagged with awareness stage and required upstream artifacts.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const emailEngine: any = new Agent(components.agent as any, {
  name: "emailEngine",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: emailEngineTools,
  maxSteps: 5,
});

export default emailEngine;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, emailEngine, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "emailEngine",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});