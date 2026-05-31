import { query, mutation, internalMutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceView, authorizeWorkspaceAdmin } from "../lib/auth";
import { truncateInput, validateInputLength, INPUT_LENGTH_LIMITS } from "../lib/inputValidation";

// ═══ KNOWLEDGEBASE — Document Management & RAG ═══

export const getDocuments = query({
  args: {
    workspaceId: v.id("workspaces"),
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    if (args.category) {
      return await ctx.db
        .query("knowledgebase")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
        .filter((q) => q.eq(q.field("category"), args.category!))
        .order("desc")
        .collect();
    }
    return await ctx.db
      .query("knowledgebase")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .order("desc")
      .collect();
  },
});

/**
 * Get all memorySemantic chunks for a specific document.
 * Chunks are identified by source starting with "knowledgebase:{documentId}:"
 */
export const getDocumentChunks = query({
  args: {
    workspaceId: v.id("workspaces"),
    documentId: v.id("knowledgebase"),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    // Verify the document exists and belongs to workspace
    const doc = await ctx.db.get(args.documentId);
    if (!doc || doc.workspaceId !== args.workspaceId) {
      return [];
    }

    // Query memorySemantic for chunks with matching source prefix
    const sourcePrefix = `knowledgebase:${args.documentId}:`;

    const allChunks = await ctx.db
      .query("memorySemantic")
      .withIndex("by_workspace_category", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();

    return allChunks.filter(
      (chunk) =>
        chunk.source.startsWith(sourcePrefix) ||
        chunk.source === `knowledgebase:${args.documentId}`
    );
  },
});

/**
 * Get processing status for a document.
 * Returns chunk count, embedded count, and processing status.
 */
export const getProcessingStatus = query({
  args: {
    workspaceId: v.id("workspaces"),
    documentId: v.id("knowledgebase"),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const doc = await ctx.db.get(args.documentId);
    if (!doc || doc.workspaceId !== args.workspaceId) {
      return null;
    }

    const sourcePrefix = `knowledgebase:${args.documentId}:`;

    const allChunks = await ctx.db
      .query("memorySemantic")
      .withIndex("by_workspace_category", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();

    const documentChunks = allChunks.filter(
      (chunk) =>
        chunk.source.startsWith(sourcePrefix) ||
        chunk.source === `knowledgebase:${args.documentId}`
    );

    const embeddedCount = documentChunks.filter(
      (chunk) => !chunk.needsReembedding
    ).length;

    const needsReembeddingCount = documentChunks.filter(
      (chunk) => chunk.needsReembedding === true
    ).length;

    return {
      documentId: doc._id,
      fileName: doc.fileName,
      totalChunks: doc.chunkCount ?? 0,
      embeddedCount,
      needsReembeddingCount,
      processingStatus: doc.processingStatus ?? "pending",
    };
  },
});

export const uploadDocument = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    fileName: v.string(),
    fileType: v.string(),
    category: v.string(),
    chunkCount: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    // Validate and truncate input
    const truncated = truncateInput(
      { fileName: args.fileName, fileType: args.fileType },
      INPUT_LENGTH_LIMITS.knowledgebase,
    );
    validateInputLength(truncated, INPUT_LENGTH_LIMITS.knowledgebase);

    return await ctx.db.insert("knowledgebase", {
      workspaceId: args.workspaceId,
      fileName: truncated.fileName as string,
      fileType: truncated.fileType as string,
      category: args.category,
      chunkCount: args.chunkCount ?? 0,
      processingStatus: "pending",
      uploadedAt: Date.now(),
    });
  },
});

export const deleteDocument = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    documentId: v.id("knowledgebase"),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceAdmin(ctx, args.workspaceId);

    const doc = await ctx.db.get(args.documentId);
    if (!doc) throw new Error("Document not found");

    // Verify document belongs to workspace
    if (doc.workspaceId !== args.workspaceId) {
      throw new Error("Document does not belong to this workspace");
    }

    // Delete all associated memorySemantic chunks
    const sourcePrefix = `knowledgebase:${args.documentId}:`;

    const allChunks = await ctx.db
      .query("memorySemantic")
      .withIndex("by_workspace_category", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();

    const documentChunks = allChunks.filter(
      (chunk) =>
        chunk.source.startsWith(sourcePrefix) ||
        chunk.source === `knowledgebase:${args.documentId}`
    );

    for (const chunk of documentChunks) {
      await ctx.db.delete(chunk._id);
    }

    // Delete the storage file if it exists
    if (doc.storageId) {
      await ctx.storage.delete(doc.storageId);
    }

    // Delete the document record
    await ctx.db.delete(args.documentId);

    return { deletedChunks: documentChunks.length };
  },
});

/**
 * Delete all chunks for a document (keeps the document record).
 */
export const deleteDocumentChunks = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    documentId: v.id("knowledgebase"),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    const doc = await ctx.db.get(args.documentId);
    if (!doc) throw new Error("Document not found");
    if (doc.workspaceId !== args.workspaceId) {
      throw new Error("Document does not belong to this workspace");
    }

    const sourcePrefix = `knowledgebase:${args.documentId}:`;

    const allChunks = await ctx.db
      .query("memorySemantic")
      .withIndex("by_workspace_category", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();

    const documentChunks = allChunks.filter(
      (chunk) =>
        chunk.source.startsWith(sourcePrefix) ||
        chunk.source === `knowledgebase:${args.documentId}`
    );

    for (const chunk of documentChunks) {
      await ctx.db.delete(chunk._id);
    }

    // Reset chunk count
    await ctx.db.patch(args.documentId, { chunkCount: 0, processingStatus: "pending" });

    return { deletedChunks: documentChunks.length };
  },
});

/**
 * Generate a storage upload URL for file storage.
 */
export const generateUploadUrl = mutation({
  args: {
    workspaceId: v.id("workspaces"),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);
    return await ctx.storage.generateUploadUrl();
  },
});