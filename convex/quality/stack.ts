import { action, internalMutation } from "../_generated/server";
import { v } from "convex/values";
import { internal } from "../_generated/api";
import { evaluateSelfCheck, getCrossPodReviewer } from "./selfCheckCriteria";

// ═══ 4-LAYER QUALITY STACK ═══
// Layer 1: Pod Self-Check — each pod evaluates its own output
// Layer 2: Compliance Guard — regulatory + brand voice check
// Layer 3: Cross-Pod Review — a different pod reviews the output
// Layer 4: Human Approval — check autonomy level for auto-approve

// ═══ LAYER 1: SELF-CHECK (Internal Mutation) ═══

export const selfCheck = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    podName: v.string(),
    platform: v.optional(v.string()),
    content: v.string(),
    metadata: v.optional(v.object({
      wordCount: v.optional(v.number()),
      readingTime: v.optional(v.number()),
      hashtags: v.optional(v.array(v.string())),
      aiModel: v.optional(v.string()),
      generationVersion: v.optional(v.number()),
    })),
  },
  handler: async (ctx, args) => {
    const result = evaluateSelfCheck(
      args.podName,
      args.content,
      args.platform,
      args.metadata,
    );

    // Update the draft's qualityScore with self-check result
    const existing = await ctx.db.get(args.draftId);
    if (existing) {
      const existingScore = (existing.qualityScore as Record<string, unknown>) ?? {};
      await ctx.db.patch(args.draftId, {
        qualityScore: ({
          ...existingScore,
          podSelfCheck: result.totalScore,
          selfCheckCriteria: result.criteria,
          selfCheckPassed: result.passed,
          selfCheckAt: result.passedAt,
        } as Record<string, unknown>),
      });
    }

    // Log as procedural memory lesson
    await ctx.db.insert("memoryProcedural", {
      workspaceId: args.workspaceId,
      podName: args.podName,
      lesson: `Self-check ${result.passed ? "passed" : "failed"} with score ${result.totalScore}`,
      category: "self_check",
      context: args.content.substring(0, 200),
      confidence: result.totalScore,
      timesApplied: 0,
      lastAppliedAt: undefined,
      isActive: true,
      version: 1,
      createdAt: Date.now(),
    });

    return result;
  },
});

// ═══ LAYER 3: CROSS-POD REVIEW (Internal Mutation) ═══

export const crossPodReview = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    podName: v.string(),
    reviewerPod: v.string(),
    content: v.string(),
    platform: v.optional(v.string()),
    metadata: v.optional(v.object({
      wordCount: v.optional(v.number()),
      readingTime: v.optional(v.number()),
      hashtags: v.optional(v.array(v.string())),
      aiModel: v.optional(v.string()),
      generationVersion: v.optional(v.number()),
    })),
  },
  handler: async (ctx, args) => {
    // The reviewer pod evaluates using its own criteria
    const reviewResult = evaluateSelfCheck(
      args.reviewerPod,
      args.content,
      args.platform,
      { ...args.metadata, crossPodReview: true },
    );

    const crossPodScore = reviewResult.totalScore;

    // Update the draft's qualityScore with cross-pod result
    const existing = await ctx.db.get(args.draftId);
    if (existing) {
      const existingScore = (existing.qualityScore as Record<string, unknown>) ?? {};
      await ctx.db.patch(args.draftId, {
        qualityScore: ({
          ...existingScore,
          crossPodReview: crossPodScore,
          crossPodReviewer: args.reviewerPod,
          crossPodCriteria: reviewResult.criteria,
          crossPodAt: Date.now(),
        } as Record<string, unknown>),
      });
    }

    // Log as procedural memory lesson (cross_pod category)
    await ctx.db.insert("memoryProcedural", {
      workspaceId: args.workspaceId,
      podName: args.reviewerPod,
      lesson: `Cross-pod review of ${args.podName}: score ${crossPodScore}`,
      category: "cross_pod",
      context: args.content.substring(0, 200),
      confidence: crossPodScore,
      timesApplied: 0,
      lastAppliedAt: undefined,
      isActive: true,
      version: 1,
      createdAt: Date.now(),
    });

    return {
      reviewerPod: args.reviewerPod,
      score: crossPodScore,
      criteria: reviewResult.criteria,
      passed: reviewResult.passed,
    };
  },
});

// ═══ RUN FULL QUALITY CHECK (Action) ═══

export const runQualityCheck = action({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    podName: v.string(),
    platform: v.optional(v.string()),
    content: v.string(),
    metadata: v.optional(v.object({
      wordCount: v.optional(v.number()),
      readingTime: v.optional(v.number()),
      hashtags: v.optional(v.array(v.string())),
      aiModel: v.optional(v.string()),
      generationVersion: v.optional(v.number()),
    })),
  },
  handler: async (ctx, args) => {
    const startTime = Date.now();

    // ─── Layer 1: Pod Self-Check ───
    const selfCheckResult = await ctx.runMutation(internal.quality.stack.selfCheck, {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      podName: args.podName,
      platform: args.platform,
      content: args.content,
      metadata: args.metadata,
    });

    // ─── Layer 2: Compliance Guard ───
    let complianceResult: {
      verdict: string;
      brandScore: number;
      complianceScore: number;
      qualityScore: number;
      issues?: Array<{ type: string; description: string; severity: string }>;
      suggestions?: string[];
    };

    try {
      complianceResult = await ctx.runMutation(internal.compliance.queries.createCheck, {
        workspaceId: args.workspaceId,
        draftId: args.draftId,
        podName: args.podName,
        verdict: determineComplianceVerdict(selfCheckResult.totalScore),
        brandScore: computeBrandScore(selfCheckResult),
        complianceScore: selfCheckResult.totalScore,
        qualityScore: selfCheckResult.totalScore,
        issues: extractIssues(selfCheckResult),
        suggestions: generateSuggestions(selfCheckResult),
      });
    } catch (error) {
      // If compliance check fails, default to FLAG with reduced scores
      complianceResult = {
        verdict: "FLAG",
        brandScore: 0.5,
        complianceScore: 0.5,
        qualityScore: selfCheckResult.totalScore,
        issues: [{ type: "system_error", description: "Compliance check failed to complete", severity: "medium" }],
      };
    }

    // ─── Layer 3: Cross-Pod Review ───
    const reviewerPod = getCrossPodReviewer(args.podName);

    const crossPodResult = await ctx.runMutation(internal.quality.stack.crossPodReview, {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      podName: args.podName,
      reviewerPod,
      content: args.content,
      platform: args.platform,
      metadata: args.metadata,
    });

    // ─── Layer 4: Human Approval ───
    const autonomyResult = await ctx.runQuery(internal.autonomy.queries.shouldAutoApprove, {
      workspaceId: args.workspaceId,
      actionType: determineActionType(args.podName, args.platform),
      riskLevel: determineRiskLevel(selfCheckResult.totalScore, complianceResult.verdict),
    });

    // ─── Aggregate Results ───
    const aggregateScore = computeAggregateScore(
      selfCheckResult.totalScore,
      complianceResult.complianceScore,
      crossPodResult.score,
      autonomyResult,
    );

    const qualityResult = {
      layer1_selfCheck: {
        podName: args.podName,
        score: selfCheckResult.totalScore,
        passed: selfCheckResult.passed,
        criteria: selfCheckResult.criteria,
      },
      layer2_compliance: {
        verdict: complianceResult.verdict,
        brandScore: complianceResult.brandScore,
        complianceScore: complianceResult.complianceScore,
        qualityScore: complianceResult.qualityScore,
        issues: complianceResult.issues,
        suggestions: complianceResult.suggestions,
      },
      layer3_crossPod: {
        reviewerPod: crossPodResult.reviewerPod,
        score: crossPodResult.score,
        passed: crossPodResult.passed,
        criteria: crossPodResult.criteria,
      },
      layer4_humanApproval: {
        autoApproved: autonomyResult.autoApprove,
        reason: autonomyResult.reason,
      },
      aggregateScore,
      finalVerdict: determineFinalVerdict(aggregateScore, complianceResult.verdict, autonomyResult),
      latencyMs: Date.now() - startTime,
    };

    // ─── Log as Episodic Memory ───
    await ctx.runMutation(internal.memory.queries.logEpisode, {
      workspaceId: args.workspaceId,
      podName: args.podName,
      eventType: "quality_check",
      summary: `Quality check for ${args.podName}: score ${aggregateScore.toFixed(3)}, verdict ${qualityResult.finalVerdict}`,
      metadata: qualityResult,
      significance: aggregateScore < 0.5 ? 0.9 : aggregateScore < 0.7 ? 0.6 : 0.3,
    });

    return qualityResult;
  },
});

// ═══ HELPER FUNCTIONS ═══

function determineComplianceVerdict(selfCheckScore: number): string {
  if (selfCheckScore >= 0.8) return "APPROVE";
  if (selfCheckScore >= 0.5) return "FLAG";
  return "BLOCK";
}

function computeBrandScore(
  selfCheckResult: { criteria: Array<{ name: string; weight: number; score: number }> },
): number {
  const voiceCriterion = selfCheckResult.criteria.find((c) => c.name === "Brand voice score");
  return voiceCriterion?.score ?? 0.5;
}

function extractIssues(
  selfCheckResult: { criteria: Array<{ name: string; score: number; details: string }> },
): Array<{ type: string; description: string; severity: string }> {
  return selfCheckResult.criteria
    .filter((c) => c.score < 0.5)
    .map((c) => ({
      type: "quality_check",
      description: c.details,
      severity: c.score < 0.3 ? "high" : "medium",
    }));
}

function generateSuggestions(
  selfCheckResult: { criteria: Array<{ name: string; score: number }> },
): string[] {
  return selfCheckResult.criteria
    .filter((c) => c.score < 0.7)
    .map((c) => `Improve ${c.name} (current: ${(c.score * 100).toFixed(0)}%)`);
}

function determineActionType(podName: string, platform?: string): string {
  const actionMap: Record<string, string> = {
    contentFactory: "social_post",
    distribution: "social_post",
    engagementHub: "engagement_reply",
    emailEngine: "email_nurture",
    seoEngine: "seo_update",
    paidGrowth: "ad_campaign",
  };
  return actionMap[podName] ?? "social_post";
}

function determineRiskLevel(selfCheckScore: number, verdict: string): string {
  if (verdict === "BLOCK" || selfCheckScore < 0.4) return "high";
  if (verdict === "FLAG" || selfCheckScore < 0.7) return "medium";
  return "low";
}

function computeAggregateScore(
  selfCheckScore: number,
  complianceScore: number,
  crossPodScore: number,
  autonomyResult: { autoApprove: boolean },
): number {
  // Weighted: self-check 30%, compliance 40%, cross-pod 20%, auto-approve bonus 10%
  const base = selfCheckScore * 0.3 + complianceScore * 0.4 + crossPodScore * 0.2;
  const autonomyBonus = autonomyResult.autoApprove ? 0.1 : 0;
  return Math.round(Math.min(1, base + autonomyBonus) * 1000) / 1000;
}

function determineFinalVerdict(
  aggregateScore: number,
  complianceVerdict: string,
  autonomyResult: { autoApprove: boolean; reason: string },
): string {
  // Compliance veto: BLOCK always wins
  if (complianceVerdict === "BLOCK") return "BLOCKED";

  // Supervised mode: always needs approval regardless of score
  if (!autonomyResult.autoApprove) return "NEEDS_APPROVAL";

  // High aggregate score with compliance approval: auto-publish
  if (aggregateScore >= 0.7 && complianceVerdict === "APPROVE") return "AUTO_PUBLISHED";

  // Medium score or compliance flagged: needs review
  if (aggregateScore >= 0.5 || complianceVerdict === "FLAG") return "NEEDS_REVIEW";

  // Low score: block
  return "BLOCKED";
}