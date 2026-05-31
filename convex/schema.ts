import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

export default defineSchema({
  ...authTables,
  // ═══ AUTH & WORKSPACE ═══
  workspaces: defineTable({
    ownerId: v.string(),
    name: v.string(),
    slug: v.string(),
    autonomyLevel: v.union(v.literal("supervised"), v.literal("auto_publish"), v.literal("graduated")),
    dailyBudgetUsd: v.number(),
    budgetUsedToday: v.number(),
    activeHoursStart: v.number(),
    activeHoursEnd: v.number(),
    timezone: v.string(),
    platforms: v.array(v.string()),
    telegramChatId: v.optional(v.string()),
    createdAt: v.number(),
    plan: v.union(v.literal("free"), v.literal("pro"), v.literal("enterprise")),
  }).index("by_slug", ["slug"])
    .index("by_owner", ["ownerId"]),

  workspaceMembers: defineTable({
    workspaceId: v.id("workspaces"),
    userId: v.string(),
    role: v.union(v.literal("owner"), v.literal("admin"), v.literal("editor"), v.literal("viewer")),
    invitedAt: v.number(),
    acceptedAt: v.optional(v.number()),
  }).index("by_workspace", ["workspaceId"])
    .index("by_user", ["userId"])
    .index("by_workspace_user", ["workspaceId", "userId"]),

  // ═══ BRAND CONTEXT (12-Section Brand Brain) ═══
  brandContext: defineTable({
    workspaceId: v.id("workspaces"),
    productName: v.string(),
    productOneLiner: v.string(),
    primaryICP: v.object({
      title: v.optional(v.string()),
      industry: v.optional(v.string()),
      companySize: v.optional(v.string()),
      painPoints: v.optional(v.array(v.string())),
      goals: v.optional(v.array(v.string())),
      demographics: v.optional(v.string()),
      psychographics: v.optional(v.string()),
    }),
    positioningStatement: v.string(),
    valueProps: v.array(v.string()),
    differentiators: v.array(v.string()),
    brandVoice: v.string(),
    voiceDoNots: v.array(v.string()),
    complianceRules: v.array(v.object({
      type: v.string(), // "prohibited_claim" | "required_disclosure" | "tone_restriction" | "data_privacy"
      description: v.string(),
      severity: v.string(), // "error" | "warning" | "info"
      pattern: v.optional(v.string()),
    })),
    activeChannels: v.array(v.string()),
    pricingTiers: v.array(v.object({
      name: v.string(),
      price: v.optional(v.string()),
      features: v.optional(v.array(v.string())),
      highlight: v.optional(v.boolean()),
    })),
    activePromoCodes: v.array(v.string()),
    language: v.string(),
    updatedAt: v.number(),
    targetKeywords: v.optional(v.array(v.object({
      keyword: v.string(),
      intent: v.string(),
      priority: v.string(),
    }))),
    competitors: v.optional(v.array(v.object({
      name: v.string(),
      url: v.optional(v.string()),
      positioning: v.optional(v.string()),
      weakPoints: v.optional(v.array(v.string())),
    }))),
    proofPoints: v.optional(v.array(v.object({
      type: v.string(),
      description: v.string(),
      source: v.optional(v.string()),
    }))),
    objections: v.optional(v.array(v.object({
      objection: v.string(),
      response: v.string(),
      category: v.string(),
    }))),
    switchingDynamics: v.optional(v.object({
      switchingCosts: v.optional(v.array(v.string())),
      triggerEvents: v.optional(v.array(v.string())),
      migrationPath: v.optional(v.string()),
    })),
    customerLanguage: v.optional(v.array(v.string())),
    goalsAndMetrics: v.optional(v.array(v.object({
      goal: v.string(),
      metric: v.string(),
      target: v.optional(v.string()),
    }))),
    existingContentChannels: v.optional(v.array(v.object({
      platform: v.string(),
      url: v.optional(v.string()),
      followers: v.optional(v.number()),
      postingFrequency: v.optional(v.string()),
    }))),
    productDocsLinks: v.optional(v.array(v.string())),
  }).index("by_workspace", ["workspaceId"]),

  // ═══ MEMORY ═══
  memorySemantic: defineTable({
    workspaceId: v.id("workspaces"),
    podName: v.optional(v.string()),
    category: v.string(), // "proof" | "voc" | "offer" | "competitor" | "knowledgebase" | "skill_reference"
    content: v.string(),
    source: v.string(),
    embedding: v.array(v.float64()),
    importance: v.optional(v.number()),
    needsReembedding: v.optional(v.boolean()),
    metadata: v.optional(v.object({
      source: v.optional(v.string()),
      confidence: v.optional(v.number()),
      tags: v.optional(v.array(v.string())),
      reembeddingAttempts: v.optional(v.number()),
    })),
    createdAt: v.number(),
  }).vectorIndex("by_embedding", {
    vectorField: "embedding",
    dimensions: 1536,
    filterFields: ["workspaceId", "podName", "category"],
  }).index("by_workspace_category", ["workspaceId", "category"]),

  memoryEpisodic: defineTable({
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    eventType: v.string(), // "published" | "approved" | "rejected" | "engagement" | "compliance_flag"
    summary: v.string(),
    metadata: v.optional(v.object({
      draftId: v.optional(v.string()),
      platform: v.optional(v.string()),
      score: v.optional(v.number()),
      details: v.optional(v.string()),
    })),
    parentEpisodeId: v.optional(v.id("memoryEpisodic")),
    significance: v.number(), // 0.0-1.0, used for Ebbinghaus decay
    createdAt: v.number(),
    decayedAt: v.optional(v.number()),
  }).index("by_workspace_and_time", ["workspaceId", "createdAt"])
    .index("by_event_type", ["workspaceId", "eventType"])
    .index("by_workspace_pod", ["workspaceId", "podName"]),

  memoryProcedural: defineTable({
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    lesson: v.string(),
    category: v.string(), // "human_feedback" | "analytics" | "self_check" | "cross_pod"
    context: v.optional(v.string()),
    confidence: v.number(), // 0.0-1.0
    timesApplied: v.number(),
    lastAppliedAt: v.optional(v.number()),
    isActive: v.boolean(),
    version: v.number(),
    createdAt: v.number(),
  }).index("by_workspace_pod", ["workspaceId", "podName"])
    .index("by_confidence", ["workspaceId", "podName", "confidence"]),

  // ═══ OBSERVABILITY ═══
  agentTraces: defineTable({
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    model: v.string(),
    threadId: v.optional(v.string()),
    parentWorkflowId: v.optional(v.string()),
    inputTokens: v.number(),
    outputTokens: v.number(),
    totalCost: v.number(),
    latencyMs: v.number(),
    qualityScore: v.optional(v.object({
      podSelfCheck: v.number(),
      compliancePass: v.boolean(),
      complianceScore: v.number(),
      crossPodReview: v.optional(v.number()),
      humanRating: v.optional(v.number()),
      humanFeedbackCategory: v.optional(v.string()),
    })),
    createdAt: v.number(),
  }).index("by_workspace", ["workspaceId"])
    .index("by_workspace_pod", ["workspaceId", "podName"])
    .index("by_created", ["createdAt"])
    .index("by_workspace_created", ["workspaceId", "createdAt"]),

  workspaceBudgets: defineTable({
    workspaceId: v.id("workspaces"),
    period: v.string(), // "daily" | "monthly"
    budgetLimit: v.number(),
    spent: v.number(),
    currency: v.string(),
    resetAt: v.number(),
  }).index("by_workspace", ["workspaceId"]),

  // ═══ COMPLIANCE ═══
  complianceTemplates: defineTable({
    workspaceId: v.id("workspaces"),
    name: v.string(), // "SEBI" | "SEC" | "GDPR" | "DPDP" | "CCPA" | "Custom"
    rules: v.array(v.object({
      type: v.string(), // "prohibited_claim" | "required_disclosure" | "tone_restriction" | "data_privacy"
      description: v.string(),
      severity: v.optional(v.string()), // "error" | "warning" | "info"
      pattern: v.optional(v.string()),
    })),
    hardOverrides: v.array(v.string()),
    isActive: v.boolean(),
    isBuiltIn: v.boolean(),
    createdAt: v.number(),
  }).index("by_workspace", ["workspaceId"]),

  // ═══ COMPLIANCE CHECKS ═══
  complianceChecks: defineTable({
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    podName: v.string(),
    verdict: v.union(v.literal("PENDING"), v.literal("APPROVE"), v.literal("FLAG"), v.literal("BLOCK")),
    brandScore: v.number(),
    complianceScore: v.number(),
    qualityScore: v.number(),
    issues: v.optional(v.array(v.object({
      type: v.string(),
      description: v.string(),
      severity: v.string(),
    }))),
    suggestions: v.optional(v.array(v.string())),
    regulatoryReferences: v.optional(v.array(v.string())),
    createdAt: v.number(),
  }).index("by_workspace", ["workspaceId"])
    .index("by_verdict", ["verdict"])
    .index("by_workspace_draft", ["workspaceId", "draftId"])
    .index("by_workspace_verdict", ["workspaceId", "verdict"])
    .index("by_workspace_created", ["workspaceId", "createdAt"])
    .index("by_draft_created", ["draftId", "createdAt"]),

  // ═══ KNOWLEDGEBASE ═══
  knowledgebase: defineTable({
    workspaceId: v.id("workspaces"),
    fileName: v.string(),
    fileType: v.string(), // "pdf" | "txt" | "md" | "docx" | "csv" | "json"
    category: v.optional(v.string()),
    chunkCount: v.optional(v.number()),
    storageId: v.optional(v.id("_storage")),
    processingStatus: v.union(v.literal("pending"), v.literal("processing"), v.literal("completed"), v.literal("failed")),
    uploadedAt: v.number(),
  }).index("by_workspace", ["workspaceId"]),

  // ═══ CONTENT & APPROVAL ═══
  contentDrafts: defineTable({
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    parentThreadId: v.optional(v.string()),
    briefId: v.optional(v.id("briefs")),
    platform: v.string(), // "linkedin" | "x" | "instagram" | etc.
    contentType: v.string(), // "post" | "article" | "email" | "ad" | "reply"
    content: v.string(),
    metadata: v.optional(v.record(v.string(), v.any())),
    mediaUrls: v.optional(v.array(v.string())),
    qualityScore: v.optional(v.object({
      podSelfCheck: v.optional(v.number()),
      complianceScore: v.optional(v.number()),
      overall: v.optional(v.number()),
    })),
    status: v.union(v.literal("draft"), v.literal("pending_review"), v.literal("approved"), v.literal("published"), v.literal("rejected"), v.literal("revision_needed")),
    complianceVerdict: v.optional(v.string()), // "PASS" | "FLAG" | "BLOCK"
    rejectionReason: v.optional(v.string()),
    publishedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_workspace", ["workspaceId"])
    .index("by_workspace_status", ["workspaceId", "status"])
    .index("by_workspace_pod", ["workspaceId", "podName"])
    .index("by_workspace_brief_platform", ["workspaceId", "briefId", "platform"])
    .index("by_workspace_status_created", ["workspaceId", "status", "createdAt"])
    .index("by_workspace_status_published", ["workspaceId", "status", "publishedAt"]),

  approvalQueue: defineTable({
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    podName: v.string(),
    platform: v.string(),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected"), v.literal("expired")),
    reviewer: v.optional(v.string()),
    verdict: v.optional(v.string()),
    feedbackCategory: v.optional(v.string()),
    feedbackText: v.optional(v.string()),
    editedContent: v.optional(v.string()),
    qualityMetrics: v.optional(v.object({
      brandScore: v.optional(v.number()),
      complianceScore: v.optional(v.number()),
      readabilityScore: v.optional(v.number()),
      overallScore: v.optional(v.number()),
    })),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
  }).index("by_workspace", ["workspaceId"])
    .index("by_workspace_status", ["workspaceId", "status"]),

  // ═══ DISTRIBUTION ═══
  scheduledPosts: defineTable({
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    platform: v.string(),
    scheduledAt: v.number(),
    originalTime: v.number(),
    status: v.union(v.literal("scheduled"), v.literal("publishing"), v.literal("published"), v.literal("failed"), v.literal("cancelled")),
    platformPostId: v.optional(v.string()),
    errorMessage: v.optional(v.string()),
    publishedAt: v.optional(v.number()),
    googleCalendarEventId: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_workspace_status", ["workspaceId", "status"])
    .index("by_scheduled", ["scheduledAt"])
    .index("by_workspace_scheduled", ["workspaceId", "scheduledAt"]),

  publishedPosts: defineTable({
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    platform: v.string(),
    platformPostId: v.string(),
    content: v.string(),
    mediaUrls: v.optional(v.array(v.string())),
    engagementMetrics: v.optional(v.object({
      likes: v.optional(v.number()),
      comments: v.optional(v.number()),
      shares: v.optional(v.number()),
      impressions: v.optional(v.number()),
      clickThroughRate: v.optional(v.number()),
    })),
    publishedAt: v.number(),
  }).index("by_workspace", ["workspaceId"])
    .index("by_platform", ["workspaceId", "platform"]),

  // ═══ AUTONOMY ═══
  podAutonomy: defineTable({
    workspaceId: v.id("workspaces"),
    podName: v.string(),
    channel: v.string(),
    level: v.union(v.literal("supervised"), v.literal("auto_publish"), v.literal("graduated")),
    consecutiveApprovals: v.number(),
    totalApprovals: v.number(),
    totalRejections: v.number(),
    lastIncident: v.optional(v.number()),
    graduatedAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_workspace_pod_channel", ["workspaceId", "podName", "channel"]),

  // ═══ PLATFORM CONNECTIONS ═══
  platformConnections: defineTable({
    workspaceId: v.id("workspaces"),
    platform: v.string(),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    platformUserId: v.optional(v.string()),
    platformAccountId: v.optional(v.string()),
    status: v.string(), // "active" | "expired" | "disconnected"
    connectedAt: v.number(),
  }).index("by_workspace_platform", ["workspaceId", "platform"]),

  // ═══ WEBHOOKS ═══
  webhookEvents: defineTable({
    workspaceId: v.id("workspaces"),
    platform: v.string(),
    idempotencyKey: v.string(),
    eventType: v.string(),
    // NOTE: v.record with v.any() is bounded by Convex's 1MB document limit.
    // The webhook handler must validate and reject payloads exceeding a
    // reasonable size (e.g., 256KB) before storage. Prefer known keys if
    // the webhook schema is stable.
    payload: v.record(v.string(), v.any()),
    status: v.string(), // "received" | "processing" | "processed" | "failed"
    retryCount: v.number(),
    maxRetries: v.number(),
    lastRetryAt: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_idempotency", ["workspaceId", "platform", "idempotencyKey"])
    .index("by_status", ["workspaceId", "status"]),

  // ═══ HUMANIZATION ═══
  humanizationState: defineTable({
    workspaceId: v.id("workspaces"),
    platform: v.string(),
    postsToday: v.number(),
    repliesToday: v.number(),
    followsToday: v.number(),
    lastPostTime: v.optional(v.number()),
    lastHookType: v.optional(v.string()),
    recentHashtags: v.optional(v.array(v.string())),
    lastResetAt: v.number(),
  }).index("by_workspace_platform", ["workspaceId", "platform"]),

  // ═══ CAMPAIGNS & BRIEFS ═══
  campaigns: defineTable({
    workspaceId: v.id("workspaces"),
    name: v.string(),
    objective: v.string(),
    status: v.string(), // "draft" | "active" | "paused" | "completed"
    startDate: v.number(),
    endDate: v.optional(v.number()),
    budget: v.optional(v.number()),
    platforms: v.array(v.string()),
    targetMetrics: v.optional(v.object({
      impressions: v.optional(v.number()),
      clicks: v.optional(v.number()),
      conversions: v.optional(v.number()),
      engagementRate: v.optional(v.number()),
      costPerAcquisition: v.optional(v.number()),
    })),
    createdAt: v.number(),
  }).index("by_workspace", ["workspaceId"])
    .index("by_status", ["status"]),

  briefs: defineTable({
    workspaceId: v.id("workspaces"),
    campaignId: v.optional(v.id("campaigns")),
    title: v.string(),
    description: v.optional(v.string()),
    objective: v.optional(v.string()),
    platforms: v.optional(v.array(v.string())),
    targetAudience: v.optional(v.string()),
    keyMessage: v.optional(v.string()),
    deadline: v.optional(v.number()),
    context: v.optional(v.string()),
    contentType: v.optional(v.string()),
    status: v.union(v.literal("draft"), v.literal("assigned"), v.literal("in_progress"), v.literal("completed")),
    assignedPod: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_workspace", ["workspaceId"])
    .index("by_workspace_status", ["workspaceId", "status"]),

  // ═══ CAMPAIGN ARTIFACTS (Composable Pipeline Outputs) ═══
  campaignArtifacts: defineTable({
    workspaceId: v.id("workspaces"),
    campaignId: v.optional(v.id("campaigns")),
    briefId: v.optional(v.id("briefs")),
    artifactType: v.string(),
    data: v.object({
      content: v.optional(v.string()),
      summary: v.optional(v.string()),
      keywords: v.optional(v.array(v.string())),
      metadata: v.optional(v.record(v.string(), v.any())),
    }),
    producedBy: v.string(),
    consumedBy: v.optional(v.array(v.string())),
    version: v.number(),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_workspace_campaign", ["workspaceId", "campaignId"])
    .index("by_workspace_type", ["workspaceId", "artifactType"])
    .index("by_active", ["workspaceId", "artifactType", "isActive"]),

  // ═══ CRM (Phase 4) ═══
  contacts: defineTable({
    workspaceId: v.id("workspaces"),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    company: v.optional(v.string()),
    title: v.optional(v.string()),
    source: v.string(), // "cold_outreach" | "inbound" | "import" | "partner"
    leadScore: v.optional(v.number()),
    status: v.string(), // "new" | "contacted" | "responded" | "qualified" | "converted" | "unqualified"
    tags: v.optional(v.array(v.string())),
    lastContactedAt: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_workspace", ["workspaceId"])
    .index("by_email", ["workspaceId", "email"]),

  // ═══ CALENDAR INTEGRATIONS ═══
  calendarIntegrations: defineTable({
    workspaceId: v.id("workspaces"),
    provider: v.string(), // "google_calendar"
    accessToken: v.string(),
    refreshToken: v.string(),
    expiresAt: v.number(),
    calendarId: v.optional(v.string()), // Google calendar ID (default: "primary")
    syncEnabled: v.boolean(),
    lastSyncedAt: v.optional(v.number()),
    status: v.union(v.literal("active"), v.literal("expired"), v.literal("disconnected")),
    connectedAt: v.number(),
  }).index("by_workspace", ["workspaceId"])
    .index("by_workspace_provider", ["workspaceId", "provider"])
    .index("by_status", ["status"]),

  // ═══ CALENDAR OAUTH STATE (CSRF Protection) ═══
  calendarOAuthStates: defineTable({
    state: v.string(),
    workspaceId: v.id("workspaces"),
    createdAt: v.number(),
  }).index("by_state", ["state"]),

  // ═══ RATE LIMITING ═══
  rateLimits: defineTable({
    workspaceId: v.id("workspaces"),
    action: v.string(), // "chat" | "brief" | etc.
    lastRequestAt: v.number(),
    requestCount: v.number(), // rolling window count
    windowStart: v.number(), // start of current window
  }).index("by_workspace_action", ["workspaceId", "action"]),

  // ═══ AUDIT LOG ═══
  auditLog: defineTable({
    workspaceId: v.id("workspaces"),
    userId: v.optional(v.string()),
    action: v.string(),
    entityType: v.string(),
    entityId: v.optional(v.string()),
    changes: v.optional(v.record(v.string(), v.any())),
    createdAt: v.number(),
  }).index("by_workspace", ["workspaceId"])
    .index("by_entity", ["workspaceId", "entityType", "entityId"]),
});