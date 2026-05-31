import { action } from "../_generated/server";
import { v } from "convex/values";
import { scrubPII } from "../lib/piiScrubbing";
import { generateEmbeddingWithRetry } from "../lib/embedding";
import { truncateInput, validateInputLength, INPUT_LENGTH_LIMITS } from "../lib/inputValidation";
import { getZeroEmbedding } from "../memory/helpers";
import { api, internal } from "../_generated/api";

// ═══ EMBEDDING CONFIG ═══
// generateEmbeddingWithRetry is now in ../lib/embedding.ts

/**
 * ═══ SEARCH KNOWLEDGE ═══
 *
 * Takes a natural-language query, generates its embedding, and performs
 * vector search across knowledgebase chunks. Returns ranked results with
 * content and metadata.
 */
export const searchKnowledge = action({
  args: {
    workspaceId: v.id("workspaces"),
    query: v.string(),
    category: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    // Auth check: verify caller identity
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Authentication required");

    // Verify workspace membership
    const member = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first();
    if (!member) throw new Error("Access denied");

    const limit = Math.min(args.limit ?? 10, 20);

    // Generate embedding for the query
    let queryEmbedding: number[];
    try {
      const { scrubbed: cleanQuery } = scrubPII(args.query);
      queryEmbedding = await generateEmbeddingWithRetry(cleanQuery);
    } catch (error) {
      console.error(`[knowledgebase/actions] Query embedding failed: ${error instanceof Error ? error.message : String(error)}`);
      return { results: [], error: "Failed to generate query embedding" };
    }

    // Vector search
    const searchResults = await ctx.vectorSearch("memorySemantic", "by_embedding", {
      vector: queryEmbedding,
      limit,
      filter: {
        workspaceId: args.workspaceId,
        ...(args.category ? { category: args.category } : {}),
      },
    });

    // Fetch full documents for each result
    const results = await Promise.all(
      searchResults.map(async (result) => {
        const doc = await ctx.db.get(result.id);
        if (!doc) return null;

        // Only return knowledgebase-sourced entries
        if (!doc.source.startsWith("knowledgebase:")) return null;

        return {
          _id: doc._id,
          content: doc.content,
          source: doc.source,
          category: doc.category,
          importance: doc.importance,
          needsReembedding: doc.needsReembedding,
          score: result.score,
          createdAt: doc.createdAt,
        };
      }),
    );

    return {
      results: results.filter((r): r is NonNullable<typeof r> => r !== null),
    };
  },
});

/**
 * ═══ UPLOAD AND PROCESS ═══
 *
 * Receives pre-chunked text from the client (the client handles PDF parsing
 * and text extraction). Creates the knowledgebase document record, then
 * processes each chunk: PII scrubbing, embedding generation, and storage
 * in memorySemantic.
 *
 * Returns the document ID and processing stats.
 */
export const uploadAndProcess = action({
  args: {
    workspaceId: v.id("workspaces"),
    fileName: v.string(),
    fileType: v.string(),
    category: v.string(),
    chunks: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    // Auth check: verify caller identity
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Authentication required");

    // Verify workspace membership
    const member = await ctx.db
      .query("workspaceMembers")
      .withIndex("by_workspace_user", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("userId", identity.subject)
      )
      .first();
    if (!member) throw new Error("Access denied");

    // Validate input lengths
    const truncated = truncateInput(
      {
        fileName: args.fileName,
        fileType: args.fileType,
      },
      INPUT_LENGTH_LIMITS.knowledgebase,
    );
    validateInputLength(truncated, INPUT_LENGTH_LIMITS.knowledgebase);

    // Create the knowledgebase document record (public mutation with auth)
    const documentId = await ctx.runMutation(api.knowledgebase.queries.uploadDocument, {
      workspaceId: args.workspaceId,
      fileName: truncated.fileName as string,
      fileType: truncated.fileType as string,
      category: args.category,
      chunkCount: args.chunks.length,
    });

    // Mark as processing
    await ctx.runMutation(internal.knowledgebase.processDocument.updateDocumentStatus, {
      documentId,
      processingStatus: "processing",
    });

    let embeddedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < args.chunks.length; i++) {
      const rawChunk = args.chunks[i];

      // Input validation and truncation
      const truncatedContent = truncateInput(
        { content: rawChunk },
        INPUT_LENGTH_LIMITS.memory,
      );
      validateInputLength(truncatedContent, INPUT_LENGTH_LIMITS.memory);

      // PII scrubbing
      const { scrubbed: cleanContent } = scrubPII(truncatedContent.content as string);

      // Truncate source to stay within limits
      const source = truncateInput(
        { source: `knowledgebase:${documentId}:${i}` },
        INPUT_LENGTH_LIMITS.memory,
      ).source as string;

      // Generate embedding with retry
      let embedding: number[];
      let needsReembedding = false;

      try {
        embedding = await generateEmbeddingWithRetry(cleanContent);
      } catch (error) {
        console.error(
          `[knowledgebase/actions] Embedding failed for chunk ${i}/${args.chunks.length}: ${error instanceof Error ? error.message : String(error)}`,
        );
        const { getZeroEmbedding } = await import("../memory/helpers");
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

    // Update document with final status
    const status = failedCount > 0
      ? (embeddedCount > 0 ? "completed" : "failed")
      : "completed";

    await ctx.runMutation(internal.knowledgebase.processDocument.updateDocumentStatus, {
      documentId,
      chunkCount: args.chunks.length,
      processingStatus: status,
    });

    return {
      documentId,
      totalChunks: args.chunks.length,
      embeddedCount,
      failedCount,
      status,
    };
  },
});