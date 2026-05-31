import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceView } from "../lib/auth";
import { scrubPII, createPIIAuditMetadata } from "../lib/piiScrubbing";

// ═══ SEMANTIC MEMORY — RAG-loaded knowledge ═══

export const getSemantic = query({
  args: {
    workspaceId: v.id("workspaces"),
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    if (args.category) {
      return await ctx.db
        .query("memorySemantic")
        .withIndex("by_workspace_category", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("category", args.category!)
        )
        .order("desc")
        .take(50);
    }
    return await ctx.db
      .query("memorySemantic")
      .withIndex("by_workspace_category", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .order("desc")
      .take(100);
  },
});

export const addSemantic = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.optional(v.string()),
    category: v.string(),
    content: v.string(),
    source: v.string(),
    importance: v.optional(v.number()),
    needsReembedding: v.optional(v.boolean()),
    metadata: v.optional(v.object({
      source: v.optional(v.string()),
      confidence: v.optional(v.number()),
      tags: v.optional(v.array(v.string())),
      reembeddingAttempts: v.optional(v.number()),
    })),
    embedding: v.optional(v.array(v.float64())),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    // ── PII Scrubbing: Remove PII from content before storage ──
    const { scrubbed: cleanContent, detected: piiDetected } = scrubPII(args.content);

    const embedding = args.embedding ?? new Array(1536).fill(0);

    // Flag for re-embedding if using zero vector fallback
    const piiMetadata = piiDetected.length > 0
      ? createPIIAuditMetadata(piiDetected.map(d => d.type), "addSemantic")
      : {};

    const metadataWithFlag = args.metadata
      ? { ...args.metadata, ...piiMetadata, needsReembedding: args.embedding ? undefined : true }
      : args.embedding
        ? piiMetadata
        : { ...piiMetadata, needsReembedding: true, reembeddingAttempts: 0 };

    return await ctx.db.insert("memorySemantic", {
      workspaceId: args.workspaceId,
      podName: args.podName,
      category: args.category,
      content: cleanContent,
      source: args.source,
      embedding,
      importance: args.importance,
      needsReembedding: args.needsReembedding ?? (!args.embedding ? true : false),
      metadata: metadataWithFlag ?? args.metadata,
      createdAt: Date.now(),
    });
  },
});

// ═══ EPISODIC MEMORY — Event logs with Ebbinghaus decay ═══

export const getEpisodic = query({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.optional(v.string()),
    eventType: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const limit = args.limit ?? 50;

    if (args.eventType) {
      return await ctx.db
        .query("memoryEpisodic")
        .withIndex("by_event_type", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("eventType", args.eventType!)
        )
        .order("desc")
        .take(limit);
    }

    return await ctx.db
      .query("memoryEpisodic")
      .withIndex("by_workspace_and_time", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .order("desc")
      .take(limit);
  },
});

export const logEpisode = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    eventType: v.string(),
    summary: v.string(),
    metadata: v.optional(v.object({
      draftId: v.optional(v.string()),
      platform: v.optional(v.string()),
      score: v.optional(v.number()),
      details: v.optional(v.string()),
    })),
    parentEpisodeId: v.optional(v.id("memoryEpisodic")),
    significance: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    // ── PII Scrubbing: Remove PII from episode summary ──
    const { scrubbed: cleanSummary } = scrubPII(args.summary);

    return await ctx.db.insert("memoryEpisodic", {
      workspaceId: args.workspaceId,
      podName: args.podName,
      eventType: args.eventType,
      summary: cleanSummary,
      metadata: args.metadata,
      parentEpisodeId: args.parentEpisodeId,
      significance: args.significance ?? 0.5,
      createdAt: Date.now(),
      decayedAt: undefined,
    });
  },
});

// ═══ PROCEDURAL MEMORY — Lessons learned ═══

export const getProcedural = query({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    if (args.podName) {
      return await ctx.db
        .query("memoryProcedural")
        .withIndex("by_workspace_pod", (q) =>
          q.eq("workspaceId", args.workspaceId).eq("podName", args.podName!)
        )
        .order("desc")
        .take(50);
    }
    return await ctx.db
      .query("memoryProcedural")
      .withIndex("by_workspace_pod", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .order("desc")
      .take(100);
  },
});

export const addLesson = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    lesson: v.string(),
    category: v.string(),
    context: v.optional(v.string()),
    confidence: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    return await ctx.db.insert("memoryProcedural", {
      workspaceId: args.workspaceId,
      podName: args.podName,
      lesson: args.lesson,
      category: args.category,
      context: args.context ?? "",
      confidence: args.confidence ?? 0.5,
      timesApplied: 0,
      lastAppliedAt: undefined,
      isActive: true,
      version: 1,
      createdAt: Date.now(),
    });
  },
});

export const markLessonApplied = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    lessonId: v.id("memoryProcedural"),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    const lesson = await ctx.db.get(args.lessonId);
    if (!lesson) throw new Error("Lesson not found");

    // Verify lesson belongs to workspace
    if (lesson.workspaceId !== args.workspaceId) {
      throw new Error("Lesson does not belong to this workspace");
    }

    await ctx.db.patch(args.lessonId, {
      timesApplied: lesson.timesApplied + 1,
      lastAppliedAt: Date.now(),
    });
  },
});

// ═══ MEMORY STATS — Dashboard overview ═══

export const getMemoryStats = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    // PERFORMANCE FIX: Use database-level aggregation with take(1) per category
    // instead of loading entire tables into memory.
    const semanticCategories = new Set<string>();
    const episodicEvents = new Set<string>();
    const proceduralCategories = new Set<string>();
    const proceduralPods = new Set<string>();

    let episodicActive = 0;
    let episodicDecayed = 0;

    // Count semantic entries (sample first 1000 to avoid OOM)
    const semanticSample = await ctx.db
      .query("memorySemantic")
      .withIndex("by_workspace_category", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .take(1000);

    // Count episodic entries (sample first 1000)
    const episodicSample = await ctx.db
      .query("memoryEpisodic")
      .withIndex("by_workspace_and_time", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .take(1000);

    // Count procedural entries (sample first 1000)
    const proceduralSample = await ctx.db
      .query("memoryProcedural")
      .withIndex("by_workspace_pod", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .take(1000);

    semanticSample.forEach((s) => semanticCategories.add(s.category));
    
    episodicSample.forEach((e) => {
      episodicEvents.add(e.eventType);
      if (e.decayedAt !== undefined) {
        episodicDecayed++;
      } else {
        episodicActive++;
      }
    });
    
    proceduralSample.forEach((p) => {
      proceduralCategories.add(p.category);
      proceduralPods.add(p.podName);
    });

    return {
      semantic: { total: semanticSample.length, categories: Array.from(semanticCategories) },
      episodic: { 
        total: episodicSample.length, 
        active: episodicActive, 
        decayed: episodicDecayed, 
        events: Array.from(episodicEvents) 
      },
      procedural: { 
        total: proceduralSample.length, 
        pods: Array.from(proceduralPods), 
        categories: Array.from(proceduralCategories) 
      },
    };
  },
});