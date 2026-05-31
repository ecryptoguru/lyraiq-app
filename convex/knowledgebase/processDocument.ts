import { internalMutation, internalAction } from "../_generated/server";
import { v } from "convex/values";
import { generateEmbeddingWithRetry } from "../lib/embedding";
import { getZeroEmbedding } from "../memory/helpers";
import { scrubPII } from "../lib/piiScrubbing";
import { truncateInput, validateInputLength, INPUT_LENGTH_LIMITS } from "../lib/inputValidation";
import { internal } from "../_generated/api";

// ═══ EMBEDDING CONFIG ═══
// generateEmbeddingWithRetry is now in ../lib/embedding.ts

// ═══ INTERNAL MUTATIONS — Used by actions to insert/update ═══

/**
 * Insert a single knowledgebase chunk as a memorySemantic entry.
 * Called from actions because they can't do direct DB writes in the same way.
 */
export const insertChunk = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    category: v.string(),
    content: v.string(),
    source: v.string(),
    embedding: v.array(v.float64()),
    importance: v.number(),
    needsReembedding: v.boolean(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("memorySemantic", {
      workspaceId: args.workspaceId,
      category: args.category,
      content: args.content,
      source: args.source,
      embedding: args.embedding,
      importance: args.importance,
      needsReembedding: args.needsReembedding,
      createdAt: Date.now(),
    });
  },
});

/**
 * Update the processing status of a knowledgebase document.
 */
export const updateDocumentStatus = internalMutation({
  args: {
    documentId: v.id("knowledgebase"),
    chunkCount: v.optional(v.number()),
    processingStatus: v.optional(v.union(v.literal("pending"), v.literal("processing"), v.literal("completed"), v.literal("failed"))),
  },
  handler: async (ctx, args) => {
    const update: Record<string, unknown> = {};
    if (args.chunkCount !== undefined) update.chunkCount = args.chunkCount;
    if (args.processingStatus !== undefined) update.processingStatus = args.processingStatus;
    await ctx.db.patch(args.documentId, update);
  },
});

// ═══ DOCUMENT PROCESSING ACTION ═══

/**
 * Process a knowledgebase document: generate embeddings for each chunk
 * and store them in memorySemantic.
 *
 * This action:
 * 1. Takes a documentId from the knowledgebase table
 * 2. Receives pre-chunked text (client-side handles PDF parsing)
 * 3. Generates embeddings for each chunk
 * 4. Stores each chunk in memorySemantic with PII scrubbing
 * 5. Updates the document record with chunkCount and processing status
 */
export const processDocument = internalAction({
  args: {
    workspaceId: v.id("workspaces"),
    documentId: v.id("knowledgebase"),
    chunks: v.array(v.string()),
    category: v.string(),
  },
  handler: async (ctx, args) => {
    // Verify workspace access via a query (actions can't use ctx.auth directly for workspace checks)
    // Authorization is handled in the calling mutation/action

    // Mark document as processing
    await ctx.runMutation(internal.knowledgebase.processDocument.updateDocumentStatus, {
      documentId: args.documentId,
      processingStatus: "processing",
    });

    let embeddedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < args.chunks.length; i++) {
      const rawChunk = args.chunks[i];

      // Input validation and truncation
      const truncated = truncateInput(
        { content: rawChunk },
        INPUT_LENGTH_LIMITS.memory,
      );
      validateInputLength(truncated, INPUT_LENGTH_LIMITS.memory);

      // PII scrubbing
      const { scrubbed: cleanContent } = scrubPII(truncated.content as string);

      // Truncate source to stay within limits
      const source = truncateInput(
        { source: `knowledgebase:${args.documentId}:${i}` },
        INPUT_LENGTH_LIMITS.memory,
      ).source as string;

      // Generate embedding with retry
      let embedding: number[];
      let needsReembedding = false;

      try {
        embedding = await generateEmbeddingWithRetry(cleanContent);
      } catch (error) {
        console.error(
          `[knowledgebase/processDocument] Embedding failed for chunk ${i}/${args.chunks.length}: ${error instanceof Error ? error.message : String(error)}`,
        );
        embedding = getZeroEmbedding();
        needsReembedding = true;
        failedCount++;
      }

      await ctx.runMutation(internal.knowledgebase.processDocument.insertChunk, {
        workspaceId: args.workspaceId,
        category: args.category,
        content: cleanContent,
        source,
        embedding,
        importance: 0.5,
        needsReembedding,
      });

      embeddedCount++;
    }

    // Update document with final chunk count and status
    const status = failedCount > 0
      ? (embeddedCount > 0 ? "completed" : "failed")
      : "completed";

    await ctx.runMutation(internal.knowledgebase.processDocument.updateDocumentStatus, {
      documentId: args.documentId,
      chunkCount: args.chunks.length,
      processingStatus: status,
    });

    return {
      documentId: args.documentId,
      totalChunks: args.chunks.length,
      embeddedCount,
      failedCount,
      status,
    };
  },
});