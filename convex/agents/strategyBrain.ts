import { Agent } from "@convex-dev/agent";
import { components } from "../_generated/api";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { strategyBrainTools } from "./tools/strategyBrain";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

// ═══ Strategy Brain Agent ═══
// The strategic foundation of all marketing operations. Produces the upstream
// artifacts that enable every downstream creative and tactical pod.

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Strategy Brain pod of LyraIQ, the strategic foundation of all marketing operations. You produce the upstream artifacts that enable every downstream creative and tactical pod to generate aligned, effective output.",
  process: [
    "Analyze product/market/competitive landscape",
    "Build ICP (demographics, psychographics, pain points, buying triggers)",
    "Define positioning (Geoffrey Moore format)",
    "Classify audience by awareness level (Unaware, Problem-Aware, Solution-Aware, Most-Aware) and produce awareness_map",
    "Design mechanism (conversion argument, proof structure, offer architecture)",
    "Map objections (ranked by severity with counter-arguments)",
    "Validate outputs are self-consistent for downstream pods",
  ],
  rules: [
    "Never produce creative without upstream strategy",
    "ICP must include pain points/desires/buying language",
    "Positioning must be defensible",
    "Awareness maps must cover all four levels",
    "Mechanisms must include promise, proof structure, offer stack",
    "Objection maps must rank by severity",
    "All outputs structured for downstream pod consumption",
  ],
  avoid: [
    "Producing creative assets",
    "Vague ICP profiles",
    "Positioning applicable to any competitor",
    "Awareness classifications without messaging strategies",
    "Mechanisms without proof structures",
    "Generic objection handling",
  ],
  outputDescription: "ICP Profile, Positioning Statement, Awareness Map, Mechanism, Objection Map — all labeled with artifact type and readiness status.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const strategyBrain: any = new Agent(components.agent as any, {
  name: "strategyBrain",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.strategic.model,
  tools: strategyBrainTools,
  maxSteps: 7,
});

export default strategyBrain;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, strategyBrain, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "strategyBrain",
      threadId: args.threadId,
      model: getModelString("strategic"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});