/**
 * Shared helpers for the memory module.
 */

const EMBEDDING_DIMENSIONS = 1536;

/**
 * Create a new zero embedding array each time to avoid shared mutable reference issues.
 * WARNING: Zero vectors cannot be used for semantic search — they will never match queries.
 * Only use this as a temporary placeholder when embedding generation fails.
 */
export function getZeroEmbedding(): number[] {
  return Array(EMBEDDING_DIMENSIONS).fill(0);
}