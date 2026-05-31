/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import { action } from "../_generated/server";
import { v } from "convex/values";
import { api, internal } from "../_generated/api";
import { scrubPII } from "../lib/piiScrubbing";

// ═══════════════════════════════════════════════════
// IMAGE GENERATION — GPT-Image-2 via Azure OpenAI
// Generates images and stores them in Convex file storage.
// Falls back to placeholder if Azure credentials are not configured.
// Includes timeout, retry, dynamic cost calculation, and PII scrubbing.
// ═══════════════════════════════════════════════════

// Timeout and retry configuration
const IMAGE_GEN_TIMEOUT_MS = 60_000; // 60 seconds
const IMAGE_DL_TIMEOUT_MS = 30_000; // 30 seconds for image download
const MAX_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 1000;

// Dynamic cost calculation based on size and quality
const IMAGE_COSTS: Record<string, { standard: number; hd: number }> = {
  "1024x1024": { standard: 0.04, hd: 0.08 },
  "1024x1792": { standard: 0.08, hd: 0.12 },
  "1792x1024": { standard: 0.08, hd: 0.12 },
};

interface AzureImageResponse {
  id: string;
  status: string;
  data?: Array<{
    url?: string;
    b64_json?: string;
    revised_prompt?: string;
  }>;
  error?: {
    code: string;
    message: string;
  };
}

export const generateImage = action({
  args: {
    prompt: v.string(),
    size: v.optional(v.string()),
    quality: v.optional(v.string()),
    style: v.optional(v.string()),
    n: v.optional(v.number()),
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    contentType: v.optional(v.string()),
    platform: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
    const apiKey = process.env.AZURE_OPENAI_API_KEY;
    const deployment = process.env.AZURE_OPENAI_DEPLOYMENT_GPT_IMAGE_2;

    if (!endpoint || !apiKey || !deployment) {
      console.warn("Azure OpenAI Image Generation credentials not configured. Returning placeholder.");
      return {
        generated: false,
        reason: "Azure OpenAI image generation credentials not configured",
        prompt: args.prompt,
        size: args.size ?? "1024x1024",
        style: args.style ?? "natural",
        note: "Set AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_API_KEY, and AZURE_OPENAI_DEPLOYMENT_GPT_IMAGE_2 environment variables.",
      };
    }

    // ── PII Scrubbing: Remove PII from image prompt ──
    const { scrubbed: cleanPrompt, detected: piiDetected } = scrubPII(args.prompt);
    if (piiDetected.length > 0) {
      console.warn(`[imageGen] PII detected and scrubbed from prompt: ${piiDetected.map(d => d.type).join(", ")}`);
    }

    // ── Dynamic cost calculation ──
    const sizeKey = args.size ?? "1024x1024";
    const qualityKey = args.quality ?? "standard";
    const sizeCosts = IMAGE_COSTS[sizeKey] ?? IMAGE_COSTS["1024x1024"];
    const costPerImage = qualityKey === "hd" ? sizeCosts.hd : sizeCosts.standard;

    const startTime = Date.now();
    let lastError: Error | null = null;

    // ── Budget gate ──
    const budget = await ctx.runQuery(api.autonomy.queries.checkBudget, {
      workspaceId: args.workspaceId,
    });
    if (!budget || budget.remaining < costPerImage) {
      return {
        generated: false,
        reason: `Budget insufficient: $${budget?.spentToday ?? 0}/$${budget?.dailyBudget ?? 0} (need $${costPerImage} per image).`,
        prompt: args.prompt,
      };
    }

    // ── Retry loop with timeout ──
    for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
      try {
        const url = `${endpoint}/openai/deployments/${deployment}/images/generations?api-version=2024-02-01`;

        // ── Timeout-aware fetch with AbortController ──
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), IMAGE_GEN_TIMEOUT_MS);

        let response: Response;
        try {
          response = await fetch(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "api-key": apiKey,
            },
            body: JSON.stringify({
              prompt: cleanPrompt,
              size: sizeKey,
              quality: qualityKey,
              style: args.style ?? "natural",
              n: args.n ?? 1,
            }),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timeoutId);
        }

        if (!response.ok) {
          const errorText = await response.text();
          // SECURITY FIX: Redact potential tokens/keys before including in error
          const safeErrorText = errorText
            .replace(/[a-zA-Z0-9_-]{20,}/g, "[REDACTED]")
            .replace(/[<>]/g, "_")
            .substring(0, 200);
          const error = new Error(`Azure API error ${response.status}: ${safeErrorText}`);

          // Don't retry client errors (4xx) except 429 (rate limit)
          if (response.status >= 400 && response.status < 500 && response.status !== 429) {
            return {
              generated: false,
              reason: `Azure API error: ${response.status}`,
              prompt: args.prompt,
              note: "Check Azure OpenAI deployment and API key configuration.",
            };
          }

          throw error;
        }

        const result: AzureImageResponse = await response.json();

        if (result.error) {
          const error = new Error(`Azure API error: ${result.error.message}`);
          // Don't retry content policy violations
          if (result.error.code === "content_policy_violation") {
            return {
              generated: false,
              reason: `Content policy violation: ${result.error.message}`,
              prompt: args.prompt,
            };
          }
          throw error;
        }

        if (!result.data || result.data.length === 0) {
          return {
            generated: false,
            reason: "No image data returned from Azure",
            prompt: args.prompt,
          };
        }

        // Process each generated image
        const images: Array<{ storageId: string | null; revisedPrompt: string | undefined; size: string }> = [];
        for (const imageData of result.data) {
          let storageId: string | null = null;

          try {
            if (imageData.url) {
              const dlController = new AbortController();
              const dlTimeoutId = setTimeout(() => dlController.abort(), IMAGE_DL_TIMEOUT_MS);
              try {
                const imageResponse = await fetch(imageData.url, { signal: dlController.signal });
                if (imageResponse.ok) {
                  const imageBuffer = await imageResponse.arrayBuffer();
                  storageId = await ctx.storage.store(
                    new Blob([new Uint8Array(imageBuffer)], { type: "image/png" })
                  );
                }
              } finally {
                clearTimeout(dlTimeoutId);
              }
            } else if (imageData.b64_json) {
              const buffer = Buffer.from(imageData.b64_json, "base64");
              storageId = await ctx.storage.store(
                new Blob([new Uint8Array(buffer)], { type: "image/png" })
              );
            }
          } catch (storageError) {
            console.error("Failed to store image blob:", storageError);
          }

          // Track spend atomically
          try {
            await ctx.runMutation(api.lib.budgetGate.spendBudget, {
              workspaceId: args.workspaceId,
              amountUsd: costPerImage,
              actionType: "image_generate",
            });
          } catch (budgetErr) {
            console.error(`[imageGen] Failed to track spend:`, budgetErr);
          }

          // Store metadata in agentTraces with DYNAMIC cost
          try {
            await ctx.runMutation(internal.observability.queries.createTrace, {
              workspaceId: args.workspaceId,
              podName: args.podName,
              model: "gpt-image-2",
              inputTokens: cleanPrompt.length,
              outputTokens: 0,
              totalCost: costPerImage,
              latencyMs: Date.now() - startTime,
              qualityScore: undefined,
            });
          } catch (error) {
            console.error(`[imageGen] Create trace step failed:`, error);
          }

          // Store as episodic memory with scrubbed prompt
          try {
            await ctx.runMutation(internal.memory.queries.logEpisode, {
              workspaceId: args.workspaceId,
              podName: args.podName,
              eventType: "image_generated",
              summary: `Generated image: ${cleanPrompt.substring(0, 100)}...`,
              significance: 0.6,
              metadata: {
                storageId,
                contentType: args.contentType,
                platform: args.platform,
                size: sizeKey,
                quality: qualityKey,
                cost: costPerImage,
                revisedPrompt: imageData.revised_prompt,
                piiScrubbed: piiDetected.length > 0,
              },
            });
          } catch (error) {
            console.error(`[imageGen] Log episode step failed:`, error);
          }

          images.push({
            storageId,
            revisedPrompt: imageData.revised_prompt,
            size: sizeKey,
          });
        }

        return {
          generated: true,
          images,
          prompt: args.prompt, // Return original prompt for UI, scrubbed was used for API
          cost: costPerImage,
          totalLatencyMs: Date.now() - startTime,
        };

      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Don't retry aborted requests or content policy violations
        if (error instanceof Error && error.name === "AbortError") {
          return {
            generated: false,
            reason: `Request timed out after ${IMAGE_GEN_TIMEOUT_MS / 1000}s`,
            prompt: args.prompt,
          };
        }

        if (attempt < MAX_RETRIES + 1) {
          const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
          console.warn(`[imageGen] Attempt ${attempt}/${MAX_RETRIES + 1} failed, retrying in ${delay}ms: ${lastError.message}`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    // All retries exhausted
    console.error(`[imageGen] All ${MAX_RETRIES + 1} attempts failed: ${lastError?.message}`);
    return {
      generated: false,
      reason: `Error after ${MAX_RETRIES + 1} attempts: ${lastError?.message ?? "Unknown error"}`,
      prompt: args.prompt,
      note: "Image generation failed after retries. Check Azure OpenAI configuration and connectivity.",
    };
  },
});

// ═══════════════════════════════════════════════════
// STORAGE URL — Get storage URL for a stored image
// ═══════════════════════════════════════════════════

export const getImageUrl = action({
  args: {
    storageId: v.string(),
  },
  handler: async (ctx, args) => {
    const url = await ctx.storage.getUrl(args.storageId);
    return { url };
  },
});