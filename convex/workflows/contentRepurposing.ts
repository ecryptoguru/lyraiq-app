import { Id } from "../_generated/dataModel";
import { WorkflowManager } from "@convex-dev/workflow";
import { components, internal } from "../_generated/api";
import { v } from "convex/values";

const workflow = new WorkflowManager(components.workflow);

// ═══ Content Repurposing ═══
// Takes a source content draft, creates platform-specific variants.
// Full error handling: each step wrapped in try/catch.

export const contentRepurposing = workflow.define({
  args: {
    workspaceId: v.id("workspaces"),
    sourceDraftId: v.id("contentDrafts"),
    targetPlatforms: v.array(v.string()),
    preserveCoreMessage: v.optional(v.boolean()),
  },
  returns: v.object({
    sourceDraftId: v.id("contentDrafts"),
    variantDraftIds: v.array(v.id("contentDrafts")),
    platforms: v.array(v.string()),
    blocked: v.number(),
    errors: v.optional(v.array(v.object({ step: v.string(), message: v.string() }))),
  }),
  handler: async (step, args) => {
    const preserveCoreMessage = args.preserveCoreMessage ?? true;
    const workflowStart = Date.now();
    const errors: Array<{ step: string; message: string }> = [];
    const blocked = 0;
    const variantDraftIds: string[] = [];

    // ── Step 1: Fetch source content draft ──
    let sourceDraft = null;
    try {
      sourceDraft = await step.runQuery(internal.content.queries.getDraft, {
        workspaceId: args.workspaceId,
        draftId: args.sourceDraftId,
      });
    } catch (error) {
      errors.push({ step: "fetch_source_draft", message: error instanceof Error ? error.message : String(error) });
      return {
        sourceDraftId: args.sourceDraftId,
        variantDraftIds: [],
        platforms: [],
        blocked: 0,
        errors: [...errors, { step: "fetch_source_draft", message: "Source draft not found — cannot repurpose" }],
      };
    }

    if (!sourceDraft) {
      try {
        await step.runMutation(internal.memory.queries.logEpisode, {
          workspaceId: args.workspaceId,
          podName: "contentRepurposing",
          eventType: "workflow_error",
          summary: `Source draft ${args.sourceDraftId} not found for repurposing`,
          metadata: { sourceDraftId: args.sourceDraftId, error: "draft_not_found" },
        });
      } catch {
        // Non-critical
      }

      return {
        sourceDraftId: args.sourceDraftId,
        variantDraftIds: [],
        platforms: [],
        blocked: 0,
        errors,
      };
    }

    // ── Step 2: Fetch brand context (best-effort) ──
    let brandContext = null;
    try {
      brandContext = await step.runQuery(
        internal.brandContext.crud.getContextForPrompt,
        { workspaceId: args.workspaceId },
      );
    } catch (error) {
      errors.push({ step: "fetch_brand_context", message: error instanceof Error ? error.message : String(error) });
    }

    // ── Step 3: Fetch strategy artifacts (best-effort) ──
    let avatarArtifact = null;
    let awarenessArtifact = null;

    const [avatarResult, awarenessResult] = await Promise.allSettled([
      step.runQuery(
        internal.campaignArtifacts.create.getByType,
        { workspaceId: args.workspaceId, artifactType: "avatar" },
      ),
      step.runQuery(
        internal.campaignArtifacts.create.getByType,
        { workspaceId: args.workspaceId, artifactType: "awareness_map" },
      ),
    ]);

    if (avatarResult.status === "fulfilled") {
      avatarArtifact = avatarResult.value;
    } else {
      errors.push({ step: "fetch_avatar_artifact", message: avatarResult.reason instanceof Error ? avatarResult.reason.message : String(avatarResult.reason) });
    }

    if (awarenessResult.status === "fulfilled") {
      awarenessArtifact = awarenessResult.value;
    } else {
      errors.push({ step: "fetch_awareness_artifact", message: awarenessResult.reason instanceof Error ? awarenessResult.reason.message : String(awarenessResult.reason) });
    }

    // ── Step 4: Create variant for each target platform ──
    for (const platform of args.targetPlatforms) {
      let variantId: string | null = null;

      try {
        variantId = await step.runMutation(
          internal.content.queries.createDraft,
          {
            workspaceId: args.workspaceId,
            podName: "contentFactory",
            platform,
            contentType: sourceDraft.contentType ?? "post",
            content: preserveCoreMessage
              ? `[Repurposed from ${sourceDraft.platform}] ${sourceDraft.content}`
              : `[Variant for ${platform}] Adapted from source draft`,
            metadata: {
              sourceDraftId: args.sourceDraftId,
              sourcePlatform: sourceDraft.platform,
              targetPlatform: platform,
              preserveCoreMessage,
              source: "contentRepurposing_workflow",
            },
            briefId: sourceDraft.briefId ?? undefined,
          },
        );
      } catch (error) {
        errors.push({ step: `create_variant_${platform}`, message: error instanceof Error ? error.message : String(error) });
        continue;
      }

      // ── Step 5: Compliance check (best-effort) ──
      try {
        await step.runMutation(internal.compliance.queries.createCheck, {
          workspaceId: args.workspaceId,
          draftId: variantId,
          podName: "complianceGuard",
          verdict: "PENDING",
          brandScore: 0,
          complianceScore: 0,
          qualityScore: 0,
        });
      } catch (error) {
        errors.push({ step: `compliance_${platform}`, message: error instanceof Error ? error.message : String(error) });
      }

      // ── Step 6: Enqueue for approval (best-effort) ──
      try {
        await step.runMutation(internal.approval.queries.enqueue, {
          workspaceId: args.workspaceId,
          draftId: variantId,
          podName: "contentFactory",
          platform,
        });
      } catch (error) {
        errors.push({ step: `enqueue_${platform}`, message: error instanceof Error ? error.message : String(error) });
      }

      if (variantId) {
        variantDraftIds.push(variantId);
      }
    }

    // ── Step 7: Log episodic memory (best-effort) ──
    try {
      await step.runMutation(internal.memory.queries.logEpisode, {
        workspaceId: args.workspaceId,
        podName: "contentRepurposing",
        eventType: errors.length > 0 ? "workflow_partial" : "repurposing_complete",
        summary: `Repurposed draft into ${variantDraftIds.length}/${args.targetPlatforms.length} variants. ${errors.length} errors.`,
        metadata: {
          sourceDraftId: args.sourceDraftId,
          sourcePlatform: sourceDraft.platform,
          targetPlatforms: args.targetPlatforms,
          variantDraftIds,
          errorCount: errors.length,
        },
      });
    } catch (error) {
      console.error(`[contentRepurposing] Log episode step failed:`, error);
    }

    // ── Step 8: Observability trace (best-effort) ──
    try {
      await step.runMutation(internal.observability.queries.createTrace, {
        workspaceId: args.workspaceId,
        podName: "contentRepurposing",
        model: "workflow_orchestrator",
        parentWorkflowId: "contentRepurposing",
        inputTokens: 0,
        outputTokens: 0,
        totalCost: 0,
        latencyMs: Date.now() - workflowStart,
      });
    } catch (error) {
      console.error(`[contentRepurposing] Observability trace step failed:`, error);
    }

    return {
      sourceDraftId: args.sourceDraftId,
      variantDraftIds: variantDraftIds as unknown as Id<"contentDrafts">[],
      platforms: args.targetPlatforms,
      blocked,
      errors: errors.length > 0 ? errors : undefined,
    };
  },
});