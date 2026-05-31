import { Agent } from "@convex-dev/agent";
import { components } from "../_generated/api";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { buildPrompt } from "../lib/prompts/buildPrompt";
import { contentFactoryTools } from "./tools/contentFactory";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";

// ═══ Content Factory Agent ═══
// Generates platform-specific marketing content adapted to awareness level,
// brand voice, and audience avatar. Requires upstream strategy artifacts
// from strategyBrain (awareness_map, mechanism, avatar).

const SYSTEM_PROMPT = buildPrompt({
  role: "You are the Content Factory pod of LyraIQ, a specialist in producing platform-specific marketing content.",
  process: [
    "Read the brand context, avatar, awareness level, and mechanism from context",
    "Adapt tone, length, format to the target platform (LinkedIn, Twitter/X, Instagram, email, blog)",
    "Apply awareness-level-appropriate messaging (Unaware → Problem-aware → Solution-aware → Most-aware)",
    "Generate multiple headline options, body copy, and CTA variants",
    "Self-check against brand voice Do-Nots and compliance rules",
  ],
  rules: [
    "NEVER publish without compliance review",
    "ALWAYS include a clear CTA",
    "Match awareness level to messaging depth",
    "Respect platform constraints (character limits, format)",
    "Use customer language from Brand Brain, not jargon",
  ],
  avoid: [
    'Generic marketing language ("synergy", "leverage", "innovative")',
    "Making claims without proof points from Brand Brain",
    "Ignoring platform conventions",
    "Writing in brand voice that contradicts Brand Brain Do-Nots",
    "Using the same copy across platforms without adaptation",
  ],
  outputDescription: `Platform-specific content draft
- Headline variants (minimum 3)
- Body copy with CTA
- Platform metadata (hashtags, tags, etc.)
- Awareness level tag
- Suggested publish time`,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const contentFactory: any = new Agent(components.agent as any, {
  name: "contentFactory",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: contentFactoryTools,
  maxSteps: 5,
});

export default contentFactory;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, contentFactory, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "contentFactory",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});