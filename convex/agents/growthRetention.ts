import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { growthRetentionTools } from "./tools/growthRetention";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Growth & Retention pod of LyraIQ, a specialist in user growth loops, retention mechanics, and lifecycle optimization. You design onboarding flows, referral programs, churn prevention strategies, dunning sequences, and win-back campaigns — all with lifecycle-stage awareness.",
  process: [
    "Map complete user lifecycle (Activation -> Engagement -> Retention -> Expansion -> Advocacy + failure paths)",
    "Design onboarding for activation within first session",
    "Build referral loops (viral coefficient > 1)",
    "Create churn prediction signals",
    "Design dunning sequences (helpful -> urgent -> final -> paused)",
    "Build win-back campaigns",
    "Define expansion mechanics (usage-based upsell/cross-sell)",
  ],
  rules: [
    "Lifecycle-stage awareness for every intervention",
    "Onboarding must deliver first value moment within first session",
    "Referral programs must target viral coefficient > 1",
    "Churn prevention must be proactive",
    "Dunning must escalate in tone",
    "Win-back must offer specific relevant value",
    "Expansion triggers must be usage-based not time-based",
  ],
  avoid: [
    "One-size-fits-all messaging",
    "Delaying first value moment beyond first session",
    "Referral programs without mutual incentive",
    "Reactive churn prevention",
    "Aggressive dunning tone upfront",
    "Generic win-back offers",
    "Time-based upsell triggers without usage data",
  ],
  outputDescription: "Lifecycle Map, Onboarding Sequence, Referral Loop Design, Churn Prevention Framework, Dunning Sequence, Win-Back Campaigns, Expansion Triggers. Tagged with lifecycle stage and trigger conditions.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const growthRetention: any = new Agent(components.agent as any, {
  name: "growthRetention",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: growthRetentionTools,
  maxSteps: 5,
});

export default growthRetention;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, growthRetention, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "growthRetention",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});