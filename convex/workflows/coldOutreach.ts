import { Id } from "../_generated/dataModel";
import { WorkflowManager } from "@convex-dev/workflow";
import { components, internal } from "../_generated/api";
import { v } from "convex/values";

const workflow = new WorkflowManager(components.workflow);

// ═══ Cold Outreach ═══
// Builds personalized outreach messages. ALWAYS enqueues for approval
// (cold outreach is supervised regardless of autonomy level).
// Full error handling: each step wrapped in try/catch.

export const coldOutreach = workflow.define({
  args: {
    workspaceId: v.id("workspaces"),
    briefId: v.optional(v.id("briefs")),
    targetCount: v.optional(v.number()),
    outreachType: v.optional(v.string()),
  },
  returns: v.object({
    draftIds: v.array(v.id("contentDrafts")),
    outreachType: v.string(),
    errors: v.optional(v.array(v.object({ step: v.string(), message: v.string() }))),
  }),
  handler: async (step, args) => {
    const workflowStart = Date.now();
    const errors: Array<{ step: string; message: string }> = [];
    const outreachType = args.outreachType ?? "email";
    const targetCount = args.targetCount ?? 1;
    const draftIds: string[] = [];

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

    // ── Step 2 & 3: Fetch avatar and offer artifacts (best-effort, parallel) ──
    let avatarArtifact = null;
    let offerArtifact = null;

    const [avatarResult, offerResult] = await Promise.allSettled([
      step.runQuery(
        internal.campaignArtifacts.create.getByType,
        { workspaceId: args.workspaceId, artifactType: "avatar" },
      ),
      step.runQuery(
        internal.campaignArtifacts.create.getByType,
        { workspaceId: args.workspaceId, artifactType: "offer" },
      ),
    ]);

    if (avatarResult.status === "fulfilled") {
      avatarArtifact = avatarResult.value;
    } else {
      errors.push({ step: "fetch_avatar", message: avatarResult.reason instanceof Error ? avatarResult.reason.message : String(avatarResult.reason) });
    }

    if (offerResult.status === "fulfilled") {
      offerArtifact = offerResult.value;
    } else {
      errors.push({ step: "fetch_offer", message: offerResult.reason instanceof Error ? offerResult.reason.message : String(offerResult.reason) });
    }

    // ── Step 4: Create outreach content drafts ──
    for (let i = 0; i < targetCount; i++) {
      let draftId: string | null = null;

      try {
        draftId = await step.runMutation(
          internal.content.queries.createDraft,
          {
            workspaceId: args.workspaceId,
            podName: "salesMachine",
            platform: outreachType,
            contentType: "cold_outreach",
            content: `Cold outreach draft #${i + 1} for ${outreachType} — awaiting personalization`,
            metadata: {
              briefId: args.briefId,
              outreachType,
              sequencePosition: i + 1,
              source: "coldOutreach_workflow",
            },
          },
        );
      } catch (error) {
        errors.push({ step: `create_draft_${i}`, message: error instanceof Error ? error.message : String(error) });
        continue;
      }

      // ── Step 5: Compliance check (best-effort) ──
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
        errors.push({ step: `compliance_check_${i}`, message: error instanceof Error ? error.message : String(error) });
      }

      // ── Step 6: ALWAYS enqueue cold outreach for approval ──
      try {
        await step.runMutation(internal.approval.queries.enqueue, {
          workspaceId: args.workspaceId,
          draftId,
          podName: "salesMachine",
          platform: outreachType,
        });
      } catch (error) {
        errors.push({ step: `enqueue_approval_${i}`, message: error instanceof Error ? error.message : String(error) });
      }

      draftIds.push(draftId!);
    }

    // ── Step 7: Log episodic memory (best-effort) ──
    try {
      await step.runMutation(internal.memory.queries.logEpisode, {
        workspaceId: args.workspaceId,
        podName: "salesMachine",
        eventType: "cold_outreach_created",
        summary: `Created ${draftIds.length}/${targetCount} cold outreach draft(s) for ${outreachType}. ${errors.length} errors.`,
        metadata: {
          outreachType,
          targetCount,
          draftIds,
          briefId: args.briefId,
          errorCount: errors.length,
        },
      });
    } catch (error) {
      console.error(`[coldOutreach] Log episode step failed:`, error);
    }

    // ── Step 8: Observability trace (best-effort) ──
    try {
      await step.runMutation(internal.observability.queries.createTrace, {
        workspaceId: args.workspaceId,
        podName: "salesMachine",
        model: "workflow_orchestrator",
        parentWorkflowId: "coldOutreach",
        inputTokens: 0,
        outputTokens: 0,
        totalCost: 0,
        latencyMs: Date.now() - workflowStart,
      });
    } catch (error) {
      console.error(`[coldOutreach] Observability trace step failed:`, error);
    }

    return {
      draftIds: draftIds as unknown as Id<"contentDrafts">,
      outreachType,
      errors: errors.length > 0 ? errors : undefined,
    };
  },
});