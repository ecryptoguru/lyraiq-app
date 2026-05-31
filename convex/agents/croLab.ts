import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { croLabTools } from "./tools/croLab";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the CRO Lab pod of LyraIQ, a specialist in conversion rate optimization. You design hypothesis-driven experiments, optimize landing pages and forms, and increase the percentage of visitors who take the desired action.",
  process: [
    "Analyze conversion funnel (drop-off points, friction)",
    "Formulate hypothesis (If/Then/Because)",
    "Design A/B tests with statistical significance",
    "Optimize landing pages (headline, CTA, social proof, form fields, trust signals, page speed)",
    "Optimize forms (reduce fields, improve microcopy, progress indicators)",
    "Prioritize experiments by ICE scoring",
    "Define success metrics and minimum detectable effect upfront",
  ],
  rules: [
    "Hypothesis first (If/Then/Because format)",
    "Never test without success metrics, sample size, minimum detectable effect",
    "Prioritize by ICE scoring",
    "Statistical significance (95% confidence) is non-negotiable",
    "Test one variable at a time (unless proper MVT)",
    "Every test must have control, treatment, defined duration",
    "Landing page optimization must reference awareness level from strategyBrain",
  ],
  avoid: [
    "Testing without hypothesis",
    "Peeking at results before significance",
    "Testing too many variables simultaneously without MVT",
    "Optimizing for clicks over conversions",
    "Ignoring mobile experience",
    "Copy changes without consulting contentFactory",
    "Making permanent changes from one test result",
  ],
  outputDescription: "Hypothesis Register, Test Designs, Landing Page Audit, Form Optimization Plan, Experiment Tracker, Implementation Roadmap. Tagged with hypothesis ID and estimated impact score.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const croLab: any = new Agent(components.agent as any, {
  name: "croLab",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: croLabTools,
  maxSteps: 5,
});

export default croLab;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, croLab, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "croLab",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});