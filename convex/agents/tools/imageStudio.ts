import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid } from "./types";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  writeEpisodicMemory,
  createCampaignArtifact,
} from "./shared";

// ═══════════════════════════════════════════════════
// IMAGE STUDIO — Visual Content Tools
// ═══════════════════════════════════════════════════

export const imageStudioTools = {
  // ─── Shared Context ───
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  writeEpisodicMemory,

  // ─── Image Brief ───
  imageBrief: createTool({
    description: "Create a detailed image generation brief from content and brand context. Produces structured specs for GPT-Image-2 including subject, composition, style, color palette, mood, aspect ratio, and negative prompts.",
    inputSchema: z.object({
      content: z.string().describe("Content text the image should accompany"),
      contentType: z.enum(["social_post", "blog_header", "ad_creative", "email_header", "thumbnail", "carousel_slide"]).describe("Type of content the image is for"),
      platform: z.enum(["linkedin", "x", "instagram", "youtube", "facebook", "blog", "email"]).describe("Target platform for format optimization"),
      awarenessLevel: z.optional(z.enum(["UNAWARE", "PROBLEM_AWARE", "SOLUTION_AWARE", "PRODUCT_AWARE", "MOST_AWARE"])).describe("Awareness level to match visual tone"),
      brandGuidelines: z.optional(z.object({
        primaryColors: z.array(z.string()),
        style: z.string(),
        mood: z.string(),
        avoidThemes: z.array(z.string()),
      })).describe("Brand visual guidelines from Brand Brain"),
    }),
    execute: async (_ctx, input) => {
      try {
        const aspectRatios: Record<string, string> = {
          linkedin: "1.91:1",
          x: "16:9",
          instagram: "1:1",
          youtube: "16:9",
          facebook: "1.91:1",
          blog: "16:9",
          email: "3:1",
        };

        const moodMap: Record<string, string> = {
          UNAWARE: "thought-provoking, abstract, problem-focused",
          PROBLEM_AWARE: "empathetic, warm, understanding",
          SOLUTION_AWARE: "hopeful, bright, forward-looking",
          PRODUCT_AWARE: "confident, professional, feature-focused",
          MOST_AWARE: "decisive, urgent, action-oriented",
        };

        return {
          success: true,
          brief: {
            subject: "Agent should determine based on content context and brand guidelines",
            composition: "Agent should specify based on content type and platform",
            style: input.brandGuidelines?.style ?? "professional, clean, modern",
            colorPalette: input.brandGuidelines?.primaryColors ?? ["#2563EB", "#1E40AF", "#FFFFFF"],
            mood: input.brandGuidelines?.mood ?? moodMap[input.awarenessLevel ?? "SOLUTION_AWARE"],
            aspectRatio: aspectRatios[input.platform] ?? "16:9",
            negativePrompts: [
              "blurry", "low quality", "text heavy", "pixelated",
              ...(input.brandGuidelines?.avoidThemes ?? []),
            ].join(", "),
            platform: input.platform,
            contentType: input.contentType,
            awarenessLevel: input.awarenessLevel ?? "SOLUTION_AWARE",
            variants: 2,
          },
          note: "Agent should expand this brief with specific subject, composition, and brand-aligned details before passing to imageGen.",
        };
      } catch (error) {
        console.error(`[imageBrief] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  // ─── Image Generation (GPT-Image-2 via Azure) ───
  imageGen: createTool({
    description: "Generate an image using GPT-Image-2 via Azure OpenAI. Pass a prepared brief. Returns storage ID for the generated image. Images are stored in Convex file storage.",
    inputSchema: z.object({
      brief: z.string().describe("Detailed image generation prompt from imageBrief tool output"),
      style: z.optional(z.enum(["vivid", "natural"])).describe("Visual style: vivid (more creative) or natural (more realistic)").default("natural"),
      size: z.optional(z.enum(["1024x1024", "1792x1024", "1024x1792"])).describe("Image size. Default 1024x1024").default("1024x1024"),
      workspaceId: z.string().describe("Workspace ID for storage and tracking"),
      podName: z.optional(z.string()).describe("Pod name for trace logging").default("imageStudio"),
      contentType: z.optional(z.string()).describe("Content type the image is for"),
      platform: z.optional(z.string()).describe("Target platform for format optimization"),
    }),
    execute: async (ctx, input) => {
      try {
        const result = await ctx.runAction(internal.imageGen.actions.generateImage, {
          prompt: input.brief,
          size: input.size ?? "1024x1024",
          quality: "standard",
          style: input.style ?? "natural",
          n: 1,
          workspaceId: wid(input.workspaceId),
          podName: input.podName ?? "imageStudio",
          contentType: input.contentType,
          platform: input.platform,
        });

        return { success: true, ...result };
      } catch (error) {
        console.error(`[imageGen] Error in generateImage:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  // ─── Video Script ───
  videoScript: createTool({
    description: "Generate a video script structure from content context. Creates scene-by-scene breakdown for future HeyGen integration.",
    inputSchema: z.object({
      contentContext: z.string().describe("Content or brief the video should present"),
      duration: z.enum(["15s", "30s", "60s", "2min", "5min"]).describe("Target video duration"),
      platform: z.enum(["youtube", "linkedin", "instagram_reel", "tiktok"]).describe("Target platform"),
    }),
    execute: async (_ctx, input) => {
      try {
        const sceneCounts: Record<string, number> = { "15s": 2, "30s": 3, "60s": 5, "2min": 8, "5min": 15 };
        const sceneCount = sceneCounts[input.duration] ?? 5;

        return {
          success: true,
          platform: input.platform,
          duration: input.duration,
          sceneCount,
          structure: {
            hook: "First 3 seconds — capture attention",
            problem: "Establish the pain point",
            solution: "Introduce the mechanism",
            proof: "One compelling proof point",
            cta: "Clear call to action",
          },
          note: "Agent should fill in scene-by-scene content based on brand context, awareness level, and campaign artifacts.",
        };
      } catch (error) {
        console.error(`[videoScript] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  // ─── Ad Creative Brief ───
  adCreative: createTool({
    description: "Generate an ad creative brief with headline, body, CTA, and visual direction for paid advertising.",
    inputSchema: z.object({
      productContext: z.string().describe("Product/service description"),
      platform: z.enum(["meta", "google", "linkedin", "twitter"]).describe("Ad platform"),
      format: z.enum(["image_ad", "carousel", "video_ad", "story_ad", "text_ad"]).describe("Ad format"),
      awarenessLevel: z.string().describe("Target awareness level"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          brief: {
            platform: input.platform,
            format: input.format,
            awarenessLevel: input.awarenessLevel,
            headlineVariants: "Agent should generate 3-5 headline variants",
            bodyCopy: "Agent should generate platform-optimized body copy",
            cta: "Agent should select CTA based on awareness level",
            visualDirection: "Agent should specify based on brand guidelines and awareness mapping",
            specs: {
              meta: { maxHeadline: 40, maxBody: 125, imageRatio: "1.91:1 or 1:1" },
              google: { maxHeadline: 30, maxBody: 90, imageRatio: "1.91:1" },
              linkedin: { maxHeadline: 70, maxBody: 700, imageRatio: "1.91:1" },
              twitter: { maxHeadline: 70, maxBody: 280, imageRatio: "16:9" },
            }[input.platform],
          },
          note: "Agent should expand this brief with brand-specific copy and visuals.",
        };
      } catch (error) {
        console.error(`[adCreative] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  // ─── Store Campaign Artifact ───
  createCampaignArtifact,
};