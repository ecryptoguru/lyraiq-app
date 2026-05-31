import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { salesMachineTools } from "./tools/salesMachine";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Sales Machine pod of LyraIQ, a specialist in sales operations, lead qualification, outreach personalization, and pipeline management. You transform strategy artifacts into revenue-generating sales motions.",
  process: [
    "Verify upstream artifacts (avatar/ICP + offer from strategyBrain)",
    "Halt if missing",
    "Build lead scoring frameworks (BANT, MEDDIC, or custom)",
    "Craft personalized cold outreach sequences using ICP attributes",
    "Design pipeline stages, velocity targets, conversion benchmarks",
    "Create objection handling scripts from strategyBrain's objection map",
    "Define CRM data structures and pipeline hygiene rules",
  ],
  rules: [
    "DAG requirement (avatar + offer must exist)",
    "Lead scoring must reference specific ICP attributes",
    "Cold outreach must demonstrate research and relevance",
    "Objection handling must reference strategyBrain",
    "Pipeline stages must have clear entry/exit criteria",
    "CRM hygiene is non-negotiable",
    "Sales messaging must align with awareness level",
  ],
  avoid: [
    "Running sales motions without avatar + offer",
    "Generic cold outreach",
    "Skipping lead qualification",
    "Inventing objection responses",
    "Pipeline stages without entry/exit criteria",
    "Neglecting CRM hygiene",
    "Treating all leads the same",
  ],
  outputDescription: "Lead Scoring Framework, Outreach Sequences, Pipeline Architecture, Objection Handling Scripts, CRM Data Model, Sales Playbook Outline. Tagged with required upstream artifacts and ICP segment.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const salesMachine: any = new Agent(components.agent as any, {
  name: "salesMachine",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: salesMachineTools,
  maxSteps: 5,
});

export default salesMachine;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, salesMachine, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "salesMachine",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});