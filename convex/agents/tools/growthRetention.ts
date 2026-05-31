import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
} from "./shared";

// ═══════════════════════════════════════════════════
// GROWTH & RETENTION — Lifecycle Optimization Tools
// ═══════════════════════════════════════════════════

export const growthRetentionTools = {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,

  onboardingFlow: createTool({
    description: "Design onboarding flows that deliver first value moment within the first session.",
    inputSchema: z.object({
      productName: z.string().describe("Product name"),
      userSegment: z.string().describe("User segment (new, churned, enterprise, self-serve)"),
      firstValueMoment: z.string().describe("The 'aha moment' — what makes users realize value"),
      steps: z.number().optional().describe("Number of onboarding steps (default 5)").default(5),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          firstValueMoment: input.firstValueMoment,
          structure: [
            { step: 1, goal: "Welcome and orient", timeEstimate: "30 seconds" },
            { step: 2, goal: "Collect minimum viable info", timeEstimate: "1 minute" },
            { step: 3, goal: "Guide to first value moment", timeEstimate: "2 minutes" },
            { step: 4, goal: "Celebrate first success", timeEstimate: "30 seconds" },
            { step: 5, goal: "Show next steps", timeEstimate: "30 seconds" },
          ].slice(0, input.steps ?? 5),
          rules: ["Deliver value BEFORE asking for more info", "Progress indicators for multi-step flows", "Skip should never block progress", "Personalize based on segment"],
        };
      } catch (error) {
        console.error(`[onboardingFlow] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  referralEngine: createTool({
    description: "Design referral programs targeting viral coefficient > 1.",
    inputSchema: z.object({
      productName: z.string(),
      incentiveStructure: z.enum(["single_sided", "double_sided", "tiered", "gamified"]).describe("Who gets rewarded"),
      productValue: z.string().describe("What the product does for users"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          incentiveStructure: input.incentiveStructure,
          designs: {
            single_sided: "Referrer gets reward, referee gets nothing. Low conversion.",
            double_sided: "Both get reward. Higher conversion. Best for B2C.",
            tiered: "More referrals = better rewards. Drives quantity.",
            gamified: "Leaderboards, badges, status. Drives engagement.",
          },
          viralCoefficient: "Agent should calculate K = invitations per user × conversion rate. Target K > 1.",
          note: "Agent should design a specific referral flow with copy, incentives, and tracking.",
        };
      } catch (error) {
        console.error(`[referralEngine] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  loyaltyProgram: createTool({
    description: "Design loyalty programs based on customer data and retention metrics.",
    inputSchema: z.object({
      productName: z.string(),
      retentionMetrics: z.object({
        churnRate: z.number().optional(),
        avgLifetime: z.number().optional(),
        avgOrderValue: z.number().optional(),
      }).optional(),
      programType: z.enum(["points", "tiers", "vip", "subscription_perks"]).describe("Loyalty program type"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          programType: input.programType,
          structure: {
            points: "Earn 1 point per $1 spent, redeem for discounts or perks",
            tiers: "Bronze → Silver → Gold → Platinum, each with increasing benefits",
            vip: "Exclusive access, early features, dedicated support for top customers",
            subscription_perks: "Monthly perks included in subscription, increasing with tenure",
          }[input.programType],
          retentionImpact: "Well-designed loyalty reduces churn by 10-25% on average",
          note: "Agent should design specific program details: point values, tier thresholds, benefit lists.",
        };
      } catch (error) {
        console.error(`[loyaltyProgram] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  winBack: createTool({
    description: "Design win-back campaigns for churned users with reason-specific messaging.",
    inputSchema: z.object({
      churnReasons: z.array(z.object({
        reason: z.string(),
        percentage: z.number().optional(),
      })).describe("Reasons users churned with percentages"),
      productName: z.string(),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          campaigns: input.churnReasons.map((cr) => ({
            reason: cr.reason,
            message: `Agent should write win-back message for: "${cr.reason}"`,
            offer: `Agent should match offer to reason (e.g. "${cr.reason}" → specific value)`,
            timing: "7-14 days after churn (not immediately, not too late)",
          })),
          sequence: [
            { timing: "Day 7", message: "Soft check-in, acknowledge they left" },
            { timing: "Day 14", message: "Specific offer addressing their reason" },
            { timing: "Day 30", message: "Final offer or survey" },
          ],
        };
      } catch (error) {
        console.error(`[winBack] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  cancelFlowManager: createTool({
    description: "Dynamic reason-to-offer mapping. Maps cancellation reasons to retention offers.",
    inputSchema: z.object({
      cancelReason: z.enum(["too_expensive", "not_using", "missing_feature", "switching", "bad_experience", "other"]),
      userData: z.object({
        tenure: z.number().optional().describe("Months as customer"),
        usageFrequency: z.string().optional().describe("How often they use the product"),
        subscriptionValue: z.number().optional().describe("Current subscription value"),
      }).optional(),
    }),
    execute: async (_ctx, input) => {
      try {
        const offerMap: Record<string, string> = {
          too_expensive: "Offer discount (20-30%), or switch to lower tier",
          not_using: "Offer pause (30-90 days), personalized onboarding, or reduced plan",
          missing_feature: "Offer roadmap preview, beta access, or workaround",
          switching: "Offer competitor comparison, exclusive features, or price match",
          bad_experience: "Offer personal support call, credit, and specific fix timeline",
          other: "Offer to talk with a human before canceling",
        };
        return {
          success: true,
          cancelReason: input.cancelReason,
          recommendedOffer: offerMap[input.cancelReason],
          retentionStrategies: [
            "Acknowledge their reason — don't argue",
            "Offer specific value, not generic discounts",
            "Make staying easier than leaving",
            "Set a review date instead of permanent cancellation",
          ],
        };
      } catch (error) {
        console.error(`[cancelFlowManager] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  dunningManager: createTool({
    description: "Payment recovery with 5 escalation tiers (Grace → Soft → Hard → Final → Churn).",
    inputSchema: z.object({
      currentTier: z.enum(["grace", "soft", "hard", "final", "churned"]).describe("Current dunning tier"),
      daysPastDue: z.number().describe("Days past payment due date"),
      subscriptionValue: z.number().optional().describe("Monthly subscription value"),
    }),
    execute: async (_ctx, input) => {
      try {
        const tiers = [
          { tier: "grace", days: "1-3", tone: "Friendly reminder", action: "Update payment info email" },
          { tier: "soft", days: "4-7", tone: "Helpful nudge", action: "Second email + in-app banner" },
          { tier: "hard", days: "8-14", tone: "Urgent", action: "Service paused, all channels, offer payment plan" },
          { tier: "final", days: "15-21", tone: "Last chance", action: "Final notice, data export offer, personal outreach" },
          { tier: "churned", days: "22+", tone: "Respectful close", action: "Account closed, data preserved 90 days, win-back flow starts" },
        ];
        const currentIndex = tiers.findIndex((t) => t.tier === input.currentTier);
        const nextTier = currentIndex < tiers.length - 1 ? tiers[currentIndex + 1] : null;

        return {
          success: true,
          currentTier: input.currentTier,
          daysPastDue: input.daysPastDue,
          currentAction: tiers[currentIndex],
          nextTier: nextTier,
          escalationSchedule: tiers,
        };
      } catch (error) {
        console.error(`[dunningManager] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  healthScoreCalculator: createTool({
    description: "Calculate a composite 0-100 customer health score. Auto-triggers interventions at thresholds.",
    inputSchema: z.object({
      usageSignals: z.object({
        loginFrequency: z.number().optional().describe("Logins per week"),
        featureUsage: z.number().optional().describe("Features used out of total"),
        supportTickets: z.number().optional().describe("Open support tickets"),
        npsScore: z.number().optional().describe("Latest NPS score 0-10"),
      }).describe("Usage signals for health calculation"),
    }),
    execute: async (_ctx, input) => {
      try {
        const { loginFrequency = 0, featureUsage = 0, supportTickets = 0, npsScore = 5 } = input.usageSignals;
        const loginScore = Math.min(loginFrequency / 5, 1) * 30;
        const featureScore = Math.min(featureUsage / 10, 1) * 25;
        const supportPenalty = Math.min(supportTickets / 3, 1) * 15;
        const npsComponent = (npsScore / 10) * 30;
        const healthScore = Math.round(Math.max(0, Math.min(100, loginScore + featureScore - supportPenalty + npsComponent)));

        let status: string;
        let action: string;
        if (healthScore > 70) { status = "Healthy"; action = "Continue nurturing"; }
        else if (healthScore > 40) { status = "At Risk"; action = "Proactive outreach"; }
        else { status = "Critical"; action = "Immediate intervention"; }

        return { success: true, healthScore, status, action, components: { loginScore: Math.round(loginScore), featureScore: Math.round(featureScore), supportPenalty: Math.round(supportPenalty), npsComponent: Math.round(npsComponent) } };
      } catch (error) {
        console.error(`[healthScoreCalculator] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};