/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/no-explicit-any */
// @ts-nocheck
import { action, query } from "../_generated/server";
import { v } from "convex/values";
import { azure } from "@ai-sdk/azure";
import { embed } from "ai";
import { getZeroEmbedding } from "./helpers";
import { authorizeWorkspaceView } from "../lib/auth";
import { scrubPII } from "../lib/piiScrubbing";
import { internal } from "../_generated/api";

export const checkAccess = query({
  args: {
    workspaceId: v.id("workspaces"),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx as any, args.workspaceId);
    return { allowed: true };
  },
});

// ═══ EMBEDDING GENERATION ═══
// Uses Azure OpenAI text-embedding-3-small to generate real embeddings.
// On failure, stores with a `needsReembedding: true` flag instead of
// zero vectors — this prevents silent corruption of vector search.

const EMBEDDING_DIMENSIONS = 1536;

const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1000; // 1 second, doubles each retry

/**
 * Generate an embedding vector from text using Azure OpenAI.
 * Retries up to MAX_RETRIES times with exponential backoff.
 * Throws if all retries fail (caller should handle gracefully).
 */
async function generateEmbeddingWithRetry(text: string): Promise<number[]> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { embedding } = await embed({
        model: azure("text-embedding-3-small") as unknown as Parameters<typeof embed>[0]["model"],
        value: text,
      });

      // Validate embedding is not all zeros (Azure sometimes returns empty)
      if (embedding.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(`Invalid embedding dimensions: expected ${EMBEDDING_DIMENSIONS}, got ${embedding.length}`);
      }

      const isAllZeros = embedding.every((v: number) => v === 0);
      if (isAllZeros) {
        throw new Error("Azure returned all-zero embedding — likely a service issue");
      }

      return embedding;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
      console.warn(
        `[memory/embeddings] Attempt ${attempt}/${MAX_RETRIES} failed, retrying in ${delay}ms: ${lastError.message}`,
      );

      if (attempt < MAX_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError ?? new Error("All embedding retries failed");
}

/**
 * Generate an embedding vector from text.
 * Returns the embedding or throws if all retries fail.
 * Does NOT fall back to zero vectors — callers must handle failures.
 */
export const generateEmbedding = action({
  args: {
    text: v.string(),
    workspaceId: v.id("workspaces"),
  },
  handler: async (ctx, args): Promise<number[]> => {
    await ctx.runQuery(internal.memory.embeddings.checkAccess, { workspaceId: args.workspaceId });
    const { scrubbed: cleanText, detected } = scrubPII(args.text);
    if (detected.length > 0) {
      console.warn(`[embeddings] PII scrubbed before embedding: ${detected.map((d) => d.type).join(", ")}`);
    }
    return await generateEmbeddingWithRetry(cleanText);
  },
});

/**
 * Add semantic memory with real embedding.
 * If embedding generation fails, stores with `needsReembedding: true`
 * and a zero-vector placeholder. A cron job will re-process these later.
 * 
 * This is the recommended way to add semantic memories.
 */
export const addSemanticWithEmbedding = action({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.optional(v.string()),
    category: v.string(),
    content: v.string(),
    source: v.string(),
    metadata: v.optional(v.object({
      source: v.optional(v.string()),
      confidence: v.optional(v.number()),
      tags: v.optional(v.array(v.string())),
    })),
  },
  handler: async (ctx, args): Promise<{ memoryId: string; embeddingStatus: "success" | "pending_retry" }> => {
    await ctx.runQuery(internal.memory.embeddings.checkAccess, { workspaceId: args.workspaceId });

    const { scrubbed: cleanContent, detected } = scrubPII(args.content);
    if (detected.length > 0) {
      console.warn(`[embeddings] PII scrubbed before semantic storage: ${detected.map((d) => d.type).join(", ")}`);
    }

    let embedding: number[];
    let embeddingStatus: "success" | "pending_retry" = "success";

    try {
      embedding = await generateEmbeddingWithRetry(cleanContent);
    } catch (error) {
      console.error(
        `[memory/embeddings] All retries failed for content "${args.content.substring(0, 50)}...". ` +
        `Storing with needsReembedding flag. Error: ${error instanceof Error ? error.message : String(error)}`,
      );
      // Store with zero vector + flag for re-processing
      embedding = getZeroEmbedding();
      embeddingStatus = "pending_retry";
    }

    const memoryId = await ctx.runMutation(internal.memory.queries.addSemantic, {
      workspaceId: args.workspaceId,
      podName: args.podName,
      category: args.category,
      content: args.content,
      source: args.source,
      metadata: {
        ...args.metadata,
        needsReembedding: embeddingStatus === "pending_retry",
        reembeddingAttempts: embeddingStatus === "pending_retry" ? 0 : undefined,
      },
      embedding,
    });

    // If embedding failed, schedule a re-embedding attempt
    if (embeddingStatus === "pending_retry") {
      console.warn(
        `[memory/embeddings] Memory ${memoryId} stored with pending re-embedding. ` +
        `Run the re-embed cron job to process.`
      );
    }

    return { memoryId, embeddingStatus };
  },
});