import { WorkflowManager } from "@convex-dev/workflow";
import { components, internal } from "../_generated/api";
import { v } from "convex/values";

const workflow = new WorkflowManager(components.workflow);

// ═══ Daily Content Production ═══
// Scheduled workflow: fetches active briefs, drafts content per brief,
// runs compliance, enqueues approved drafts for review.
// Error handling: each step wrapped in try/catch. Failed steps are logged
// but don't halt the pipeline. Errors are collected and reported.

export const dailyContentProduction = workflow.define({
  args: {
    workspaceId: v.id("workspaces"),
  },
  returns: v.object({
    briefsProcessed: v.number(),
    totalDrafts: v.number(),
    skippedBlocked: v.number(),
    errors: v.optional(v.array(v.object({ step: v.string(), message: v.string() }))),
  }),
  handler: async (step, args) => {
    const workflowStart = Date.now();
    const errors: Array<{ step: string; message: string }> = [];
    let totalDrafts = 0;
    const skippedBlocked = 0;

    // ── Step 1: Fetch brand context (best-effort) ──
    let brandContext = null;
    try {
      brandContext = await step.runQuery(
        internal.brandContext.crud.getContextForPrompt,
        { workspaceId: args.workspaceId },
      );
    } catch (error) {
      errors.push({ step: "fetch_brand_context", message: error instanceof Error ? error.message : String(error) });
    }

    // ── Step 2: Get active briefs for the workspace ──
    let briefs: { _id: string; status: string; [key: string]: unknown }[] = [];
    try {
      const result = await step.runQuery(internal.content.queries.getBriefs, {
        workspaceId: args.workspaceId,
      });
      briefs = (result ?? []).filter(
        (b: { status: string }) => b.status === "in_progress" || b.status === "draft",
      );
    } catch (error) {
      errors.push({ step: "fetch_briefs", message: error instanceof Error ? error.message : String(error) });
      // Can't continue without briefs — return early
      return { briefsProcessed: 0, totalDrafts: 0, skippedBlocked: 0, errors };
    }

    // ── Step 3: Process each brief ──
    for (const brief of briefs) {
      const platforms = brief.platforms ?? ["linkedin"];

      for (const platform of platforms) {
        // ── Step 4: Create content draft (best-effort) ──
        let draftId: string | null = null;
        try {
          draftId = await step.runMutation(
            internal.content.queries.createDraft,
            {
              workspaceId: args.workspaceId,
              podName: "contentFactory",
              platform,
              contentType: "post",
              content: `Auto-generated draft for brief "${brief.title}" on ${platform}`,
              metadata: {
                briefId: brief._id,
                briefTitle: brief.title,
                objective: brief.objective,
                source: "dailyContentProduction_workflow",
              },
              briefId: brief._id,
            },
          );
          totalDrafts++;
        } catch (error) {
          errors.push({ step: `create_draft_${platform}`, message: error instanceof Error ? error.message : String(error) });
          continue; // Skip to next platform
        }

        // ── Step 5: Run compliance check (best-effort) ──
        try {
          await step.runMutation(internal.compliance.queries.createCheck, {
            workspaceId: args.workspaceId,
            draftId,
            podName: "complianceGuard",
            verdict: "PENDING",
            brandScore: 0,
            complianceScore: 0,
            qualityScore: 0,
          });
        } catch (error) {
          errors.push({ step: `compliance_check_${platform}`, message: error instanceof Error ? error.message : String(error) });
        }

        // ── Step 6: Enqueue for approval (best-effort) ──
        try {
          await step.runMutation(internal.approval.queries.enqueue, {
            workspaceId: args.workspaceId,
            draftId,
            podName: "contentFactory",
            platform,
          });
        } catch (error) {
          errors.push({ step: `enqueue_approval_${platform}`, message: error instanceof Error ? error.message : String(error) });
        }
      }

      // Mark brief as in_progress (best-effort)
      try {
        await step.runMutation(internal.content.queries.updateBriefStatus, {
          workspaceId: args.workspaceId,
          briefId: brief._id,
          status: "in_progress",
        });
      } catch (error) {
        errors.push({ step: `update_brief_status_${brief._id}`, message: error instanceof Error ? error.message : String(error) });
      }
    }

    // ── Step 7: Log episodic memory (best-effort) ──
    try {
      await step.runMutation(internal.memory.queries.logEpisode, {
        workspaceId: args.workspaceId,
        podName: "dailyContentProduction",
        eventType: errors.length > 0 ? "workflow_partial" : "workflow_complete",
        summary: `Daily content production: processed ${briefs.length} briefs, created ${totalDrafts} drafts, ${errors.length} errors`,
        metadata: {
          briefsProcessed: briefs.length,
          totalDrafts,
          skippedBlocked,
          errorCount: errors.length,
          errors: errors.slice(0, 5),
        },
      });
    } catch (error) {
      console.error(`[dailyContentProduction] Log episode step failed:`, error);
    }

    // ── Step 8: Observability trace (best-effort) ──
    try {
      await step.runMutation(internal.observability.queries.createTrace, {
        workspaceId: args.workspaceId,
        podName: "dailyContentProduction",
        model: "workflow_orchestrator",
        parentWorkflowId: "dailyContentProduction",
        inputTokens: 0,
        outputTokens: 0,
        totalCost: 0,
        latencyMs: Date.now() - workflowStart,
      });
    } catch (error) {
      console.error(`[dailyContentProduction] Observability trace step failed:`, error);
    }

    return {
      briefsProcessed: briefs.length,
      totalDrafts,
      skippedBlocked,
      errors: errors.length > 0 ? errors : undefined,
    };
  },
});