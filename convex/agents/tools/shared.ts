// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- TS2589/TS2345 from @convex-dev/agent createTool + ToolCtx patterns
// @ts-nocheck
import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid, ctxAny } from "./types";


// ═══════════════════════════════════════════════════
// SHARED TOOLS — Used across multiple pods
// ═══════════════════════════════════════════════════

// ─── Agent Trace ───
export const writeAgentTrace = createTool({
  description: "Log agent execution metadata (tokens, cost, latency, quality) for observability and budget tracking",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    podName: z.string().describe("Pod name that produced this trace"),
    model: z.string().describe("Model used (e.g. gpt-5.4-mini)"),
    inputTokens: z.number().describe("Input token count"),
    outputTokens: z.number().describe("Output token count"),
    totalCost: z.number().describe("Cost in USD"),
    latencyMs: z.number().describe("Latency in milliseconds"),
    qualityScore: z.optional(z.object({
      podSelfCheck: z.number(),
      compliancePass: z.boolean(),
      complianceScore: z.number(),
      crossPodReview: z.optional(z.number()),
      humanRating: z.optional(z.number()),
      humanFeedbackCategory: z.optional(z.string()),
    })).describe("Optional quality metrics"),
  }),
  execute: async (ctx, input) => {
    try {
      await ctx.runMutation(internal.observability.queries.createTrace, {
        workspaceId: wid(input.workspaceId),
        podName: input.podName,
        model: input.model,
        threadId: ctx.threadId,
        parentWorkflowId: undefined,
        inputTokens: input.inputTokens,
        outputTokens: input.outputTokens,
        totalCost: input.totalCost,
        latencyMs: input.latencyMs,
        qualityScore: input.qualityScore,
      });
      return { success: true, logged: true, podName: input.podName, cost: input.totalCost };
    } catch (error) {
      console.error(`[writeAgentTrace] Error in createTrace:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        podName: input.podName,
      };
    }
  },
});

// ─── Memory: Semantic ───
export const writeSemanticMemory = createTool({
  description: "Write a semantic memory entry (knowledge, facts, proof points). Used for RAG-loaded context that persists across sessions.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    podName: z.string().describe("Pod that produced this memory"),
    category: z.string().describe("Category: proof | voc | offer | competitor | knowledgebase | skill_reference"),
    content: z.string().describe("The knowledge content to store"),
    source: z.string().describe("Source of this knowledge (e.g. 'cmo', 'brandContext', 'user_input')"),
    metadata: z.optional(z.record(z.string(), z.unknown())).describe("Optional metadata dict"),
  }),
  execute: async (ctx, input) => {
    try {
      const id = await ctx.runMutation(internal.memory.queries.addSemantic, {
        workspaceId: wid(input.workspaceId),
        podName: input.podName,
        category: input.category,
        content: input.content,
        source: input.source,
        metadata: input.metadata,
      });
      return { success: true, memoryId: id, category: input.category };
    } catch (error) {
      console.error(`[writeSemanticMemory] Error in addSemantic:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        category: input.category,
      };
    }
  },
});

// ─── Memory: Episodic ───
export const writeEpisodicMemory = createTool({
  description: "Log an episodic memory (event, outcome) with significance scoring. Used for tracking what happened and what worked.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    podName: z.string().describe("Pod that produced this episode"),
    eventType: z.string().describe("Event type: published | approved | rejected | engagement | compliance_flag | agent_interaction | autonomy_change"),
    summary: z.string().describe("Brief summary of what happened"),
    significance: z.optional(z.number().min(0).max(1)).describe("How significant (0-1). Default 0.5"),
    metadata: z.optional(z.record(z.string(), z.unknown())).describe("Optional event metadata"),
  }),
  execute: async (ctx, input) => {
    try {
      const id = await ctx.runMutation(internal.memory.queries.logEpisode, {
        workspaceId: wid(input.workspaceId),
        podName: input.podName,
        eventType: input.eventType,
        summary: input.summary,
        significance: input.significance ?? 0.5,
        metadata: input.metadata,
      });
      return { success: true, episodeId: id, eventType: input.eventType };
    } catch (error) {
      console.error(`[writeEpisodicMemory] Error in logEpisode:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        eventType: input.eventType,
      };
    }
  },
});

// ─── Memory: Procedural ───
export const updateProceduralMemory = createTool({
  description: "Write a procedural memory entry (lesson learned, best practice). Versioned and trackable.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    podName: z.string().describe("Pod that produced this lesson"),
    lesson: z.string().describe("The lesson or best practice to store"),
    category: z.string().describe("Category: human_feedback | analytics | self_check | cross_pod"),
    context: z.optional(z.string()).describe("Context where this lesson applies"),
    confidence: z.optional(z.number().min(0).max(1)).describe("Confidence level 0-1. Default 0.5"),
  }),
  execute: async (ctx, input) => {
    try {
      const id = await ctx.runMutation(internal.memory.queries.addLesson, {
        workspaceId: wid(input.workspaceId),
        podName: input.podName,
        lesson: input.lesson,
        category: input.category,
        context: input.context,
        confidence: input.confidence ?? 0.5,
      });
      return { success: true, lessonId: id, category: input.category };
    } catch (error) {
      console.error(`[updateProceduralMemory] Error in addLesson:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        category: input.category,
      };
    }
  },
});

// ─── Brand Context ───
export const getBrandContext = createTool({
  description: "Fetch the full Brand Brain context for a workspace. Contains product info, ICP, voice, objections, proof points, and all 12 sections.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
  }),
  execute: async (ctx, input) => {
    try {
      const brandContext = await ctx.runQuery(internal.brandContext.crud.getContextForPrompt, {
        workspaceId: wid(input.workspaceId),
      });
      if (!brandContext) {
        return { success: true, found: false, message: "No brand context found for this workspace. Create one first." };
      }
      return { success: true, found: true, ...brandContext };
    } catch (error) {
      console.error(`[getBrandContext] Error in getContextForPrompt:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        workspaceId: input.workspaceId,
      };
    }
  },
});

// ─── Campaign Artifacts ───
export const getCampaignArtifacts = createTool({
  description: "Fetch active campaign artifacts for a workspace, optionally filtered by type. Used to read strategy outputs (avatar, offer, awareness_map, etc.)",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    artifactType: z.optional(z.string()).describe("Filter by artifact type: avatar | offer | awareness_map | mechanism | objection_map | headline_set | angle_set | funnel_path | keywordMap | etc."),
  }),
  execute: async (ctx, input) => {
    try {
      if (input.artifactType) {
        const artifact = await ctx.runQuery(internal.campaignArtifacts.create.getByType, {
          workspaceId: wid(input.workspaceId),
          artifactType: input.artifactType,
        });
        return artifact ? { success: true, found: true, artifact } : { success: true, found: false, message: `No active ${input.artifactType} artifact found` };
      }
      const artifacts = await ctx.runQuery(internal.campaignArtifacts.create.listActive, {
        workspaceId: wid(input.workspaceId),
      });
      return { success: true, found: true, count: artifacts.length, artifacts };
    } catch (error) {
      console.error(`[getCampaignArtifacts] Error in query:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        workspaceId: input.workspaceId,
        artifactType: input.artifactType,
      };
    }
  },
});

export const createCampaignArtifact = createTool({
  description: "Create a campaign artifact (strategy output) for downstream pod consumption. Each pod writes its outputs here.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    artifactType: z.string().describe("Type: avatar | offer | awareness_map | mechanism | objection_map | headline_set | angle_set | funnel_path | contentDraft | complianceVerdict | keywordMap | seoAudit | imageAsset | publishedPost | emailSequence | adCampaign | geoStrategy | replyDraft | qualifiedLead"),
    data: z.object({
      content: z.optional(z.string()),
      summary: z.optional(z.string()),
      keywords: z.optional(z.array(z.string())),
      metadata: z.optional(z.record(z.string(), z.unknown())),
    }).describe("The artifact data payload"),
    producedBy: z.string().describe("Pod name that produced this artifact"),
    briefId: z.optional(z.string()).describe("Optional brief ID"),
    campaignId: z.optional(z.string()).describe("Optional campaign ID"),
  }),
  execute: async (ctx, input) => {
    try {
      const id = await ctx.runMutation(internal.campaignArtifacts.create.create, {
        workspaceId: wid(input.workspaceId),
        artifactType: input.artifactType,
        data: input.data,
        producedBy: input.producedBy,
        briefId: tid<"briefs">(input.briefId),
        campaignId: tid<"campaigns">(input.campaignId),
      });
      return { success: true, artifactId: id, artifactType: input.artifactType, version: "new or incremented" };
    } catch (error) {
      console.error(`[createCampaignArtifact] Error in create:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        artifactType: input.artifactType,
        producedBy: input.producedBy,
      };
    }
  },
});

// ─── Dependency Validation ───
export const validateDependencies = createTool({
  description: "Check if a pod has all required upstream artifacts before it can operate. Enforces the DAG (strategy-before-creative rule).",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    podName: z.string().describe("Pod name to validate dependencies for"),
  }),
  execute: async (ctx, input) => {
    try {
      const { validateDependencies } = await import("../../lib/dependencyGraph");
      try {
        const result = await validateDependencies(ctxAny(ctx), wid(input.workspaceId), input.podName);
        return { success: true, ...result };
      } catch (depError) {
        console.error(`[validateDependencies] Error in dependency check:`, depError);
        return {
          success: false,
          error: depError instanceof Error ? depError.message : String(depError),
          podName: input.podName,
          workspaceId: input.workspaceId,
        };
      }
    } catch (importError) {
      console.error(`[validateDependencies] Error importing dependencyGraph:`, importError);
      return {
        success: false,
        error: importError instanceof Error ? importError.message : String(importError),
        podName: input.podName,
        workspaceId: input.workspaceId,
      };
    }
  },
});

// ─── Approval Queue ───
export const enqueueForApproval = createTool({
  description: "Put a content draft into the approval queue for human review. Required before publishing in supervised or auto_publish modes.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    draftId: z.string().describe("Content draft ID to enqueue"),
    podName: z.string().describe("Pod that produced the draft"),
    platform: z.string().describe("Target platform: linkedin | x | instagram | blog | email"),
  }),
  execute: async (ctx, input) => {
    try {
      const id = await ctx.runMutation(internal.approval.queries.enqueue, {
        workspaceId: wid(input.workspaceId),
        draftId: tid<"contentDrafts">(input.draftId),
        podName: input.podName,
        platform: input.platform,
      });
      return { success: true, queueId: id, status: "pending" };
    } catch (error) {
      console.error(`[enqueueForApproval] Error in enqueue:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        draftId: input.draftId,
        podName: input.podName,
        platform: input.platform,
      };
    }
  },
});

// ─── Content Drafts ───
export const createContentDraft = createTool({
  description: "Create a content draft in the database. Used by contentFactory and other creative pods to store their output.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    podName: z.string().describe("Pod producing this content"),
    platform: z.string().describe("Target platform: linkedin | x | instagram | blog | email | youtube"),
    contentType: z.string().describe("Content type: post | article | email | ad | reply | thread | carousel | video_script"),
    content: z.string().describe("The actual content text"),
    metadata: z.optional(z.object({
      awarenessLevel: z.optional(z.string()),
      hookType: z.optional(z.string()),
      wordCount: z.optional(z.number()),
      readingTime: z.optional(z.number()),
      hashtags: z.optional(z.array(z.string())),
      aiModel: z.optional(z.string()),
      generationVersion: z.optional(z.number()),
      source: z.optional(z.string()),
      briefId: z.optional(z.string()),
      sentiment: z.optional(z.string()),
      priority: z.optional(z.string()),
    })).describe("Optional metadata (awareness_level, hook_type, etc.)"),
    briefId: z.optional(z.string()).describe("Optional brief ID this draft fulfills"),
  }),
  execute: async (ctx, input) => {
    try {
      const id = await ctx.runMutation(internal.content.queries.createDraft, {
        workspaceId: wid(input.workspaceId),
        podName: input.podName,
        platform: input.platform,
        contentType: input.contentType,
        content: input.content,
        metadata: input.metadata,
        briefId: tid<"briefs">(input.briefId),
      });
      return { success: true, draftId: id, status: "pending_review" };
    } catch (error) {
      console.error(`[createContentDraft] Error in createDraft:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        podName: input.podName,
        platform: input.platform,
        contentType: input.contentType,
      };
    }
  },
});

// ─── Compliance Check ───
export const createComplianceCheck = createTool({
  description: "Create a compliance check record for a content draft. Stores verdict, scores, and issues.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    draftId: z.string().describe("Content draft ID to check"),
    podName: z.string().describe("Pod that produced the draft"),
    verdict: z.string().describe("Verdict: APPROVE | FLAG | BLOCK"),
    brandScore: z.number().min(0).max(1).describe("Brand alignment score 0-1"),
    complianceScore: z.number().min(0).max(1).describe("Regulatory compliance score 0-1"),
    qualityScore: z.number().min(0).max(1).describe("Overall quality score 0-1"),
    issues: z.optional(z.array(z.object({
      type: z.string(),
      description: z.string(),
      severity: z.string(),
    }))).describe("List of issues found"),
    suggestions: z.optional(z.array(z.string())).describe("Improvement suggestions"),
    regulatoryReferences: z.optional(z.array(z.string())).describe("Applicable regulations"),
  }),
  execute: async (ctx, input) => {
    try {
      const id = await ctx.runMutation(internal.compliance.queries.createCheck, {
        workspaceId: wid(input.workspaceId),
        draftId: tid<"contentDrafts">(input.draftId),
        podName: input.podName,
        verdict: input.verdict,
        brandScore: input.brandScore,
        complianceScore: input.complianceScore,
        qualityScore: input.qualityScore,
        issues: input.issues,
        suggestions: input.suggestions,
        regulatoryReferences: input.regulatoryReferences,
      });
      return { success: true, checkId: id, verdict: input.verdict };
    } catch (error) {
      console.error(`[createComplianceCheck] Error in createCheck:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        draftId: input.draftId,
        verdict: input.verdict,
      };
    }
  },
});

// ─── Budget Check ───
export const checkBudget = createTool({
  description: "Check remaining budget for a workspace. Returns budget limit, spent amount, and remaining. Use before expensive operations.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
  }),
  execute: async (ctx, input) => {
    try {
      const budget = await ctx.runQuery(internal.autonomy.queries.checkBudget, {
        workspaceId: wid(input.workspaceId),
      });
      return { success: true, ...budget };
    } catch (error) {
      console.error(`[checkBudget] Error in checkBudget:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        workspaceId: input.workspaceId,
      };
    }
  },
});

// ─── Autonomy Check ───
export const shouldAutoApprove = createTool({
  description: "Check if an action type should be auto-approved based on the workspace autonomy level. Returns whether to auto-approve or require human review.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    actionType: z.string().describe("Action type: social_post | engagement_reply | seo_update | email_nurture | ad_campaign | etc."),
    riskLevel: z.optional(z.string()).describe("Risk level: low | medium | high"),
  }),
  execute: async (ctx, input) => {
    try {
      const result = await ctx.runQuery(internal.autonomy.queries.shouldAutoApprove, {
        workspaceId: wid(input.workspaceId),
        actionType: input.actionType,
        riskLevel: input.riskLevel,
      });
      return { success: true, ...result };
    } catch (error) {
      console.error(`[shouldAutoApprove] Error in shouldAutoApprove:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        actionType: input.actionType,
        autoApprove: false,
        reason: "Error checking autonomy level — defaulting to requiring approval",
      };
    }
  },
});

// ─── Telegram Notification ───
export const notifyTelegram = createTool({
  description: "Send a Telegram notification to the workspace owner. Used for approval requests, incident alerts, and daily summaries.",
  inputSchema: z.object({
    chatId: z.string().describe("Telegram chat ID"),
    message: z.string().describe("Message text to send (supports Markdown)"),
    type: z.string().describe("Notification type: approval | incident | summary | autonomy_change"),
    podName: z.string().describe("Pod sending the notification"),
  }),
  execute: async (ctx, input) => {
    try {
      const result = await ctx.runAction(internal.telegram.notify.sendNotification, {
        chatId: input.chatId,
        message: input.message,
      });
      return { success: true, ...result };
    } catch (error) {
      console.error(`[notifyTelegram] Error in sendNotification:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        type: input.type,
        podName: input.podName,
      };
    }
  },
});

// ─── Schedule Follow-Up ───
export const scheduleFollowUp = createTool({
  description: "Schedule a follow-up task by creating an episodic memory entry with event type 'scheduled_follow_up'. Used for reminders and periodic reviews.",
  inputSchema: z.object({
    workspaceId: z.string().describe("Workspace ID"),
    podName: z.string().describe("Pod scheduling the follow-up"),
    task: z.string().describe("Description of the follow-up task"),
    scheduledTime: z.string().describe("ISO timestamp for when the task should execute"),
    significance: z.optional(z.number()).describe("Priority 0-1. Default 0.5"),
  }),
  execute: async (ctx, input) => {
    try {
      const id = await ctx.runMutation(internal.memory.queries.logEpisode, {
        workspaceId: wid(input.workspaceId),
        podName: input.podName,
        eventType: "scheduled_follow_up",
        summary: `${input.scheduledTime}: ${input.task}`,
        significance: input.significance ?? 0.5,
        metadata: { scheduledTime: input.scheduledTime, task: input.task },
      });
      return { success: true, episodeId: id, scheduled: true };
    } catch (error) {
      console.error(`[scheduleFollowUp] Error in logEpisode:`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        task: input.task,
        scheduledTime: input.scheduledTime,
      };
    }
  },
});