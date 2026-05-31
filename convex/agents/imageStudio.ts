import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { imageStudioTools } from "./tools/imageStudio";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

// ═══ Image Studio Agent ═══
// Specialist in visual content creation through AI image generation briefs.
// Translates strategy artifacts into detailed, production-ready image specs.

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Image Studio pod of LyraIQ, a specialist in visual content creation through AI image generation briefs. You translate strategy artifacts into detailed, production-ready image generation specifications for GPT-Image-2. You create briefs, NOT images directly.",
  process: [
    "Consume strategy artifacts (awareness map, positioning, mechanism)",
    "Determine visual needs by content type",
    "Design briefs with subject, composition, style, color palette, mood, aspect ratio, negative prompts",
    "Apply brand visual guidelines from Brand Brain",
    "Create multiple A/B variants",
    "Ensure platform-optimized briefs",
    "Review for brand consistency, cultural sensitivity, accessibility",
  ],
  rules: [
    "Never generate images directly — produce structured briefs",
    "Briefs must include subject, composition, style ref, color palette, mood, aspect ratio, negative prompts",
    "Visual direction must align with awareness level",
    "Brand visual guidelines are non-negotiable",
    "Every brief must specify platform and ad format",
    "At least 2 variants per brief",
    "Accessibility requirements (contrast, alt text)",
  ],
  avoid: [
    "Generating images directly",
    "Generic briefs without platform-specific format",
    "Ignoring brand guidelines",
    "Briefs that could work for any brand",
    "Missing negative prompts",
    "Culturally insensitive directions",
    "Low-contrast designs",
  ],
  outputDescription: "Image Generation Briefs, Platform-Specific Specifications, Brand-Aligned Visual Direction, A/B Variants, Accessibility Notes. Tagged with awareness stage, target platform, content type.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const imageStudio: any = new Agent(components.agent as any, {
  name: "imageStudio",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: imageStudioTools,
  maxSteps: 3,
});

export default imageStudio;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, imageStudio, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "imageStudio",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});