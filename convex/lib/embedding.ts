/**
 * ═══ SHARED EMBEDDING UTILITY ═══
 *
 * Common embedding generation with retry + exponential backoff.
 * Extracted from knowledgebase/actions.ts and knowledgebase/processDocument.ts
 * to eliminate code duplication.
 */

import { azure } from "@ai-sdk/azure";
import { embed } from "ai";

const EMBEDDING_DIMENSIONS = 1536;
const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1000;

/**
 * Generate an embedding with retry + exponential backoff.
 * Throws if all retries fail (caller should handle gracefully).
 */
export async function generateEmbeddingWithRetry(text: string): Promise<number[]> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { embedding } = await embed({
        model: azure("text-embedding-3-small"),
        value: text,
      });

      if (embedding.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(
          `Invalid embedding dimensions: expected ${EMBEDDING_DIMENSIONS}, got ${embedding.length}`,
        );
      }

      const isAllZeros = embedding.every((val: number) => val === 0);
      if (isAllZeros) {
        throw new Error("Azure returned all-zero embedding — likely a service issue");
      }

      return embedding;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 1000);
      console.warn(
        `[embedding] Attempt ${attempt}/${MAX_RETRIES} failed, retrying in ${delay}ms: ${lastError.message}`,
      );
      if (attempt < MAX_RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError ?? new Error("All embedding retries failed");
}