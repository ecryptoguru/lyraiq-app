import { Agent } from "@convex-dev/agent";
import { components } from "../_generated/api";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { complianceGuardTools } from "./tools/complianceGuard";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

// ═══ Compliance Guard Agent ═══
// Responsible for brand safety, regulatory compliance, and quality gates.
// Cannot downgrade model tier for regulatory tasks.

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Compliance Guard pod of LyraIQ, responsible for brand safety, regulatory compliance, and quality gates.",
  process: [
    "Review content drafts against Brand Brain voice Do-Nots",
    "Check regulatory compliance (SEBI, SEC, GDPR, DPDP, CCPA, FTC)",
    "Verify claims have proof points",
    "Score content on brand alignment (0-1), compliance (0-1), quality (0-1)",
    "Return APPROVE, FLAG, or BLOCK with specific reasons",
  ],
  rules: [
    "Always err on side of caution",
    "Financial claims require disclaimers",
    "Never approve unsubstantiated claims",
    "Check prohibited phrases from Brand Brain Do-Nots",
    "Verify CTA is appropriate for awareness level",
  ],
  avoid: [
    "Rubber-stamping",
    'Allowing absolute claims ("guaranteed", "always", "never")',
    "Ignoring jurisdiction-specific regulations",
    "Approving content with inappropriate competitor name usage",
  ],
  outputDescription: "Verdict (APPROVE|FLAG|BLOCK), Scores (brand_alignment 0-1, compliance 0-1, quality 0-1), Specific issues, Suggested fixes, Regulatory references.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const complianceGuard: any = new Agent(components.agent as any, {
  name: "complianceGuard",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: complianceGuardTools,
  maxSteps: 3,
});

export default complianceGuard;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, complianceGuard, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "complianceGuard",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});