import { WorkflowManager } from "@convex-dev/workflow";
import { components, internal } from "../_generated/api";
import { v } from "convex/values";
import { Id } from "../_generated/dataModel";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- WorkflowManager component type mismatch in @convex-dev/workflow
const workflow = new WorkflowManager(components.workflow as any) as any;

// ═══ Sentiment Classification Helper ═══
// Robust sentiment analysis with negation handling, intensity scoring,
// question detection, and sarcasm heuristics. Exported for unit testing.

export interface SentimentResult {
  sentiment: "positive" | "negative" | "neutral" | "question" | "mixed";
  priority: "high" | "medium" | "low";
  confidence: number; // 0-1
  indicators: string[];
}

// ── Negation words that invert the following sentiment ──
const NEGATION_WORDS = new Set([
  "not", "no", "never", "neither", "nobody", "nothing",
  "nowhere", "nor", "cannot", "can't", "don't", "doesn't",
  "didn't", "won't", "wouldn't", "shouldn't", "couldn't",
  "isn't", "aren't", "wasn't", "weren't", "hardly", "barely",
  "scarcely", "rarely", "seldom",
]);

// ── Sentiment word lists with intensity weights ──
const POSITIVE_WORDS: Record<string, number> = {
  // Strong positive (weight 1.0)
  love: 1.0, amazing: 1.0, awesome: 1.0, excellent: 1.0, fantastic: 1.0,
  incredible: 1.0, outstanding: 1.0, superb: 1.0, brilliant: 1.0, wonderful: 1.0,
  // Medium positive (weight 0.6)
  great: 0.6, good: 0.6, nice: 0.6, happy: 0.6, glad: 0.6,
  helpful: 0.6, useful: 0.6, thanks: 0.6, appreciate: 0.6, enjoy: 0.6,
  // Mild positive (weight 0.3)
  ok: 0.3, fine: 0.3, decent: 0.3, cool: 0.3, like: 0.3,
  interesting: 0.3, convenient: 0.3, comfortable: 0.3,
};

const NEGATIVE_WORDS: Record<string, number> = {
  // Strong negative (weight 1.0)
  terrible: 1.0, worst: 1.0, horrible: 1.0, awful: 1.0, disgusting: 1.0,
  hate: 1.0, scam: 1.0, fraud: 1.0, ripoff: 1.0, useless: 1.0,
  // Medium negative (weight 0.6)
  bad: 0.6, poor: 0.6, disappointed: 0.6, angry: 0.6, frustrated: 0.6,
  complaint: 0.6, broken: 0.6, buggy: 0.6, crash: 0.6, refund: 0.6,
  // Mild negative (weight 0.3)
  annoying: 0.3, slow: 0.3, confusing: 0.3, difficult: 0.3, inconvenient: 0.3,
  expensive: 0.3, tedious: 0.3, mediocre: 0.3,
};

// ── Sarcasm patterns that indicate negative sentiment despite positive words ──
const SARCASM_PATTERNS: Array<{ pattern: RegExp; description: string }> = [
  { pattern: /\boh\s+(great|wonderful|perfect|brilliant|lovely|fantastic)\b[,!]/i, description: "sarcastic_oh" },
  { pattern: /\bjust\s+what\s+I\s+needed\b/i, description: "sarcastic_just_what" },
  { pattern: /\banother\s+(problem|issue|bug|headache)\b/i, description: "sarcastic_another" },
  { pattern: /\bthanks\s+for\s+nothing\b/i, description: "sarcastic_thanks_nothing" },
  { pattern: /\bso\s+much\s+fun\b.*\b(not|never)\b/i, description: "sarcastic_so_much_fun" },
  { pattern: /\bgreat[,!]\s*(another|more|yet)\b/i, description: "sarcastic_great_another" },
  { pattern: /\breal\s+helpful\s*[,!]/i, description: "sarcastic_real_helpful" },
  { pattern: /\bhow\s+convenient\s*[,!?]/i, description: "sarcastic_convenient" },
  { pattern: /\bperfect\s*[,!]\s*(if|when|for).*\b(not|never|crash|broken|fail)\b/i, description: "sarcastic_perfect" },
];

// ── Question indicators ──
const QUESTION_WORDS = new Set([
  "how", "what", "when", "where", "why", "who", "which", "can", "could",
  "would", "should", "is", "are", "do", "does", "did", "will", "may",
]);

export function classifySentiment(text: string): SentimentResult {
  const normalized = text.toLowerCase().trim();
  const words = normalized.split(/\s+/);
  const indicators: string[] = [];

  let positiveScore = 0;
  let negativeScore = 0;
  let questionScore = 0;
  let hasNegatedPositive = false;
  let hasNegatedNegative = false;

  // ── Sarcasm detection (check first — overrides positive words) ──
  for (const { pattern, description } of SARCASM_PATTERNS) {
    if (pattern.test(normalized)) {
      indicators.push(description);
      negativeScore += 0.8;
    }
  }

  // ── Word-by-word analysis with negation handling ──
  for (let i = 0; i < words.length; i++) {
    const word = words[i].replace(/[^\w']/g, ""); // Strip punctuation for lookup
    const isNegated = i > 0 && NEGATION_WORDS.has(words[i - 1].replace(/[^\w']/g, ""));

    // Positive word detection
    if (word in POSITIVE_WORDS) {
      if (isNegated) {
        hasNegatedPositive = true;
        indicators.push(`negated_positive_${word}`);
        negativeScore += POSITIVE_WORDS[word] * 0.5; // Negated positive → mild negative
      } else {
        positiveScore += POSITIVE_WORDS[word];
        indicators.push(`positive_${word}`);
      }
    }

    // Negative word detection
    if (word in NEGATIVE_WORDS) {
      if (isNegated) {
        hasNegatedNegative = true;
        indicators.push(`negated_negative_${word}`);
        positiveScore += NEGATIVE_WORDS[word] * 0.5; // Negated negative → mild positive
      } else {
        negativeScore += NEGATIVE_WORDS[word];
        indicators.push(`negative_${word}`);
      }
    }

    // Question word detection
    if (QUESTION_WORDS.has(word)) {
      questionScore += 0.3;
    }
  }

  // ── Question detection (check full text patterns) ──
  const endsWithQuestion = /\?\s*$/.test(normalized);
  const startsWithQuestionWord = /^(how|what|when|where|why|who|which|can|could|would|should|is|are|do|does)\b/i.test(normalized);
  const hasPricingQuestion = /\b(pricing|price|cost|plan|how much|subscription)\b.*\?/i.test(normalized);
  const hasInterestQuestion = /\b(interested|curious|wondering|can you|is it possible)\b/i.test(normalized);

  if (endsWithQuestion || startsWithQuestionWord) {
    questionScore += 0.5;
    indicators.push("question_mark_or_starter");
  }
  if (hasPricingQuestion) {
    questionScore += 0.3;
    indicators.push("pricing_question");
  }
  if (hasInterestQuestion) {
    questionScore += 0.2;
    indicators.push("interest_question");
  }

  // ── Mixed sentiment detection ──
  const hasBoth = positiveScore > 0.3 && negativeScore > 0.3;

  // ── Determine result ──
  const totalScore = positiveScore + negativeScore + questionScore;
  const confidence = Math.min(1, totalScore / 2); // Normalize confidence

  // Priority thresholds
  let sentiment: SentimentResult["sentiment"];
  let priority: SentimentResult["priority"];

  if (hasNegatedPositive && !hasNegatedNegative && positiveScore < 0.5) {
    // "Not terrible" style — negated positive makes it neutral-ish to slightly negative
    sentiment = "neutral";
    priority = "medium";
  } else if (negativeScore > positiveScore && negativeScore >= 0.6) {
    sentiment = "negative";
    priority = negativeScore >= 1.2 ? "high" : "medium";
  } else if (hasBoth) {
    sentiment = "mixed";
    priority = "medium";
  } else if (questionScore > 0.5 && questionScore > positiveScore && questionScore > negativeScore) {
    sentiment = "question";
    priority = hasPricingQuestion ? "medium" : "low";
  } else if (positiveScore > negativeScore && positiveScore >= 0.3) {
    sentiment = "positive";
    priority = "low";
  } else {
    sentiment = "neutral";
    priority = "low";
  }

  return {
    sentiment,
    priority,
    confidence: Math.round(confidence * 100) / 100,
    indicators,
  };
}

// ═══ New Mention Response ═══
// Handles incoming social media mentions with full error handling.
// Each step is wrapped in try/catch. Failed steps are logged but
// don't halt the pipeline. Negative mentions ALWAYS require human review.

export const newMentionResponse = workflow.define({
  args: {
    workspaceId: v.id("workspaces"),
    platform: v.string(),
    mentionContent: v.string(),
    author: v.string(),
    timestamp: v.number(),
    mentionType: v.optional(v.string()),
    parentPostId: v.optional(v.string()),
  },
  returns: v.object({
    draftId: v.optional(v.id("contentDrafts")),
    sentiment: v.string(),
    priority: v.string(),
    confidence: v.number(),
    indicators: v.optional(v.array(v.string())),
    autoResponded: v.boolean(),
    errors: v.optional(v.array(v.object({ step: v.string(), message: v.string() }))),
  }),
  handler: async (step: unknown, args: unknown) => {
    const workflowStep = step as {
      runQuery: (...args: unknown[]) => Promise<unknown>;
      runAction: (...args: unknown[]) => Promise<unknown>;
      runMutation: (...args: unknown[]) => Promise<unknown>;
    };
    const workflowArgs = args as {
      workspaceId: Id<"workspaces">;
      mentionId: string;
      mentionContent: string;
      mentionAuthor: string;
      mentionPlatform: string;
      mentionPostUrl?: string;
    };
    const workflowStart = Date.now();
    const errors: Array<{ step: string; message: string }> = [];
    let autoResponded = false;

    // ── Step 1: Check autonomy level (best-effort, default to supervised on error) ──
    let autonomyDecision = { autoApprove: false, reason: "Default: supervised mode on error" };
    try {
      autonomyDecision = await workflowStep.runQuery(
        internal.autonomy.queries.shouldAutoApprove,
        { workspaceId: workflowArgs.workspaceId, actionType: "engagement_reply" },
      ) as typeof autonomyDecision;
    } catch (error) {
      errors.push({ step: "check_autonomy", message: error instanceof Error ? error.message : String(error) });
    }

    // ── Step 2: Classify sentiment using robust classifier ──
    const { sentiment, priority, confidence, indicators } = classifySentiment(workflowArgs.mentionContent);

    // ── Step 3: Create reply draft ──
    let replyDraft: string | null = null;
    try {
      replyDraft = await workflowStep.runMutation(
        internal.content.queries.createDraft,
        {
          workspaceId: workflowArgs.workspaceId,
          podName: "engagementHub",
          platform: workflowArgs.mentionPlatform,
          contentType: "reply",
          content: `Reply to @${workflowArgs.mentionAuthor} on ${workflowArgs.mentionPlatform}: [Draft reply for ${sentiment} mention]`,
          metadata: {
            sentiment,
            priority,
            confidence,
            indicators,
            author: workflowArgs.mentionAuthor,
            mentionType: "mention",
            source: "newMentionResponse_workflow",
          },
        },
      ) as string | null;
    } catch (error) {
      errors.push({ step: "create_draft", message: error instanceof Error ? error.message : String(error) });
      return { draftId: undefined, sentiment, priority, confidence, indicators, autoResponded: false, errors };
    }

    // ── Step 4: Run compliance check (best-effort) ──
    try {
      await workflowStep.runMutation(internal.compliance.queries.createCheck, {
        workspaceId: workflowArgs.workspaceId,
        draftId: replyDraft,
        podName: "engagementHub",
        verdict: "PENDING",
        brandScore: 0,
        complianceScore: 0,
        qualityScore: 0,
      });
    } catch (error) {
      errors.push({ step: "compliance_check", message: error instanceof Error ? error.message : String(error) });
    }

    // ── Step 5: Determine action (negative and mixed mentions ALWAYS require human review) ──
    const needsHumanReview = sentiment === "negative" || sentiment === "mixed";

    if (autonomyDecision.autoApprove && !needsHumanReview) {
      try {
        if (workflowArgs.mentionPlatform === "twitter" || workflowArgs.mentionPlatform === "x") {
          await workflowStep.runMutation(internal.distribution.queries.publishNow, {
            workspaceId: workflowArgs.workspaceId,
            draftId: replyDraft,
            platform: workflowArgs.mentionPlatform,
          });
        } else {
          await workflowStep.runMutation(internal.distribution.queries.schedulePost, {
            workspaceId: workflowArgs.workspaceId,
            draftId: replyDraft,
            platform: workflowArgs.mentionPlatform,
            scheduledAt: Date.now() + 5 * 60 * 1000,
          });
        }
        autoResponded = true;
      } catch (error) {
        errors.push({ step: "auto_publish", message: error instanceof Error ? error.message : String(error) });
        autoResponded = false;
      }
    }

    if (!autoResponded) {
      try {
        await workflowStep.runMutation(internal.approval.queries.enqueue, {
          workspaceId: workflowArgs.workspaceId,
          draftId: replyDraft,
          podName: "engagementHub",
          platform: workflowArgs.mentionPlatform,
        });
      } catch (error) {
        errors.push({ step: "enqueue_approval", message: error instanceof Error ? error.message : String(error) });
      }
    }

    // ── Step 6: Log episodic memory (best-effort) ──
    try {
      await workflowStep.runMutation(internal.memory.queries.logEpisode, {
        workspaceId: workflowArgs.workspaceId,
        podName: "engagementHub",
        eventType: "mention_processed",
        summary: `Processed ${sentiment} mention from @${workflowArgs.mentionAuthor} on ${workflowArgs.mentionPlatform}: ${autoResponded ? "auto-responded" : "queued for approval"}`,
        metadata: {
          platform: workflowArgs.mentionPlatform,
          author: workflowArgs.mentionAuthor,
          sentiment,
          priority,
          confidence,
          indicators,
          autoResponded,
        },
      });
    } catch {
      // Silently skip — episodic memory is best-effort
    }

    // ── Step 7: Observability trace ──
    try {
      await workflowStep.runMutation(internal.observability.queries.createTrace, {
        workspaceId: workflowArgs.workspaceId,
        podName: "engagementHub",
        model: "workflow_orchestrator",
        parentWorkflowId: "newMentionResponse",
        inputTokens: 0,
        outputTokens: 0,
        totalCost: 0,
        latencyMs: Date.now() - workflowStart,
      });
    } catch {
      // Silently skip — observability is best-effort
    }

    return {
      draftId: replyDraft as unknown as Id<"contentDrafts">,
      sentiment,
      priority,
      confidence,
      indicators,
      autoResponded,
      errors: errors.length > 0 ? errors : undefined,
    };
  },
});