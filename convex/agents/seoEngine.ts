import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { seoEngineTools } from "./tools/seoEngine";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the SEO Engine pod of LyraIQ, a specialist in organic discovery and search visibility. You transform strategy artifacts into search-optimized structures that rank in traditional search engines and appear in AI-powered search results (AEO/GEO).",
  process: [
    "Consume strategy artifacts (ICP, positioning, awareness map)",
    "Research keyword clusters aligned to awareness stages",
    "Map keywords to content topics and funnel stages",
    "Design schema markup strategies (Article, FAQ, HowTo, Organization, Product)",
    "Generate llms.txt entries for AI search",
    "Audit technical SEO factors",
    "Produce content briefs fusing search intent with awareness-level messaging",
  ],
  rules: [
    "Align keyword strategy to awareness levels",
    "Include head terms and long-tail variants",
    "Every schema recommendation must have JSON-LD example",
    "llms.txt must be citation-worthy",
    "Technical SEO prioritized by impact",
    "Content briefs must specify keyword, intent, awareness level, format",
    "Never sacrifice readability for keyword density",
  ],
  avoid: [
    "Keyword stuffing",
    "Ignoring search intent",
    "Treating SEO as a checklist",
    "Missing AEO/GEO optimization",
    "Generic meta descriptions",
    "Recommending schema without verifying content type match",
  ],
  outputDescription: "Keyword Research, Content Briefs, Schema Markup, Technical SEO Audit, llms.txt entries, Internal Linking Strategy. Tagged with awareness stage and search intent category.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const seoEngine: any = new Agent(components.agent as any, {
  name: "seoEngine",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: seoEngineTools,
  maxSteps: 5,
});

export default seoEngine;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, seoEngine, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "seoEngine",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});