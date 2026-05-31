import { WorkflowManager } from "@convex-dev/workflow";
import { api, components } from "../_generated/api";
import { v } from "convex/values";
import { Id } from "../_generated/dataModel";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const workflow = new WorkflowManager(components.workflow as any) as any;

export const strategyToCreative = workflow.define({
  args: {
    workspaceId: v.id("workspaces"),
    briefId: v.id("briefs"),
    platforms: v.array(v.string()),
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- WorkflowManager step/args types are inferred at define() time
  handler: async (step: any, args: any) => {
    const workflowStart = Date.now();
    const errors: Array<{ step: string; message: string }> = [];
    const createdArtifactIds: string[] = [];
    const draftIds: string[] = [];

    // ── Step 1: Verify brand context exists ──
    try {
      await step.runQuery(
        api.brandContext.crud.getContextForPrompt,
        { workspaceId: args.workspaceId },
      );
    } catch (error) {
      errors.push({ step: "fetch_brand_context", message: error instanceof Error ? error.message : String(error) });
    }

    // ── Step 2: Run Strategy Brain Agent ──
    try {
      await step.runAction(api.agents.strategyBrain.generate, {
        workspaceId: args.workspaceId,
        prompt: `Develop strategic foundation artifacts for Brief ID: ${args.briefId} in Workspace ID: ${args.workspaceId}.
Specifically:
1. Develop Moore-style positioning/offer.
2. Build ICP / avatar.
3. Design funnel path and awareness map.
4. Build failed method vs new mechanism.
5. Extract dominant emotional desires and map objections.
Ensure you use your tools to save these active artifacts for Brief ID: ${args.briefId}.`
      });
    } catch (error) {
      errors.push({ step: "run_strategy_brain", message: error instanceof Error ? error.message : String(error) });
      // FAIL-CLOSED: Do not proceed with creative work if strategy foundation fails
      return {
        avatarId: undefined,
        offerId: undefined,
        awarenessMapId: undefined,
        mechanismId: undefined,
        objectionMapId: undefined,
        draftIds: [],
        errors,
      };
    }

    // ── Step 3: Verify strategy artifacts exist ──
    const artifactTypes = ["avatar", "offer", "awareness_map", "mechanism", "objection_map"];
    for (const type of artifactTypes) {
      try {
        const existing = await step.runQuery(
          api.campaignArtifacts.create.getByType,
          { workspaceId: args.workspaceId, artifactType: type }
        );
        if (existing) {
          createdArtifactIds.push(existing._id);
        } else {
          errors.push({ step: `verify_${type}`, message: `Required upstream artifact "${type}" missing after strategyBrain run.` });
        }
      } catch (error) {
        errors.push({ step: `verify_${type}`, message: error instanceof Error ? error.message : String(error) });
      }
    }

    // If any required artifacts are missing, halt creative pipeline
    if (createdArtifactIds.length < artifactTypes.length) {
      errors.push({ step: "artifact_gate", message: `Missing ${artifactTypes.length - createdArtifactIds.length} required upstream artifacts. Halting creative pipeline.` });
      return {
        avatarId: createdArtifactIds[0] as unknown as Id<"campaignArtifacts">,
        offerId: createdArtifactIds[1] as unknown as Id<"campaignArtifacts">,
        awarenessMapId: createdArtifactIds[2] as unknown as Id<"campaignArtifacts">,
        mechanismId: createdArtifactIds[3] as unknown as Id<"campaignArtifacts">,
        objectionMapId: createdArtifactIds[4] as unknown as Id<"campaignArtifacts">,
        draftIds: [],
        errors,
      };
    }

    // ── Step 4: Generate content drafts per platform ──
    for (const platform of args.platforms) {
      try {
        // Run contentFactory agent for this platform
        try {
          await step.runAction(api.agents.contentFactory.generate, {
            workspaceId: args.workspaceId,
            prompt: `Generate a platform-specific marketing content draft for platform: ${platform} under Brief ID: ${args.briefId} in Workspace ID: ${args.workspaceId}.
Adapt length and format to platform rules. Use the upstream strategy artifacts (avatar, offer, mechanism, awareness_map) that were generated for this brief. Ensure you call the createContentDraft tool to save the draft.`
          });
        } catch (agentErr) {
          errors.push({ step: `run_content_factory_${platform}`, message: agentErr instanceof Error ? agentErr.message : String(agentErr) });
          // Skip compliance and approval for failed platform; do not create placeholder
          continue;
        }

        // Fetch draft created by contentFactory
        const draft = await step.runQuery(
          api.content.queries.getDraftByBriefAndPlatform,
          { workspaceId: args.workspaceId, briefId: args.briefId, platform }
        );

        if (!draft) {
          errors.push({ step: `fetch_draft_${platform}`, message: `contentFactory did not create a draft for ${platform}.` });
          continue;
        }
        const draftId = draft._id;

        // ── Step 5: Real compliance review via complianceGuard agent ──
        try {
          await step.runAction(api.agents.complianceGuard.generate, {
            workspaceId: args.workspaceId,
            prompt: `Review the following draft content for brand safety, regulatory compliance, and quality.
Draft ID: ${draftId}
Platform: ${platform}
Content: ${draft.content ?? "(no content)"}
Workspace ID: ${args.workspaceId}

Return a structured verdict with:
- verdict: APPROVE | FLAG | BLOCK
- brandScore: 0-1
- complianceScore: 0-1
- qualityScore: 0-1
- issues: list of specific issues
- suggestions: improvement suggestions
Then call the createComplianceCheck tool to record the result.`
          });
        } catch (complianceErr) {
          errors.push({ step: `compliance_review_${platform}`, message: complianceErr instanceof Error ? complianceErr.message : String(complianceErr) });
        }

        // ── Step 6: Enqueue for approval ──
        try {
          await step.runMutation(api.approval.queries.enqueue, {
            workspaceId: args.workspaceId,
            draftId,
            podName: "contentFactory",
            platform,
          });
        } catch (error) {
          errors.push({ step: `enqueue_approval_${platform}`, message: error instanceof Error ? error.message : String(error) });
        }

        draftIds.push(draftId);
      } catch (error) {
        errors.push({ step: `create_draft_${platform}`, message: error instanceof Error ? error.message : String(error) });
      }
    }

    // ── Step 10: Log episodic memory (best-effort) ──
    try {
      await step.runMutation(api.memory.queries.logEpisode, {
        workspaceId: args.workspaceId,
        podName: "strategyToCreative",
        eventType: errors.length > 0 ? "workflow_partial" : "workflow_complete",
        summary: `Strategy-to-Creative pipeline: ${draftIds.length}/${args.platforms.length} drafts created. ${errors.length} errors.`,
        metadata: {
          briefId: args.briefId,
          platforms: args.platforms,
          draftCount: draftIds.length,
          errorCount: errors.length,
          errors: errors.slice(0, 5),
        },
      });
    } catch (error) {
      console.error(`[strategyToCreative] Log episode step failed:`, error);
    }

    // ── Step 11: Observability trace (best-effort) ──
    try {
      await step.runMutation(api.observability.queries.createTrace, {
        workspaceId: args.workspaceId,
        podName: "strategyToCreative",
        model: "workflow_orchestrator",
        parentWorkflowId: "strategyToCreative",
        inputTokens: 0,
        outputTokens: 0,
        totalCost: 0,
        latencyMs: Date.now() - workflowStart,
      });
    } catch (error) {
      console.error(`[strategyToCreative] Observability trace step failed:`, error);
    }

    return {
      avatarId: createdArtifactIds[0] as unknown as Id<"campaignArtifacts">,
      offerId: createdArtifactIds[1] as unknown as Id<"campaignArtifacts">,
      awarenessMapId: createdArtifactIds[2] as unknown as Id<"campaignArtifacts">,
      mechanismId: createdArtifactIds[3] as unknown as Id<"campaignArtifacts">,
      objectionMapId: createdArtifactIds[4] as unknown as Id<"campaignArtifacts">,
      draftIds: draftIds as unknown as Id<"contentDrafts">[],
      errors: errors.length > 0 ? errors : undefined,
    };
  },
});