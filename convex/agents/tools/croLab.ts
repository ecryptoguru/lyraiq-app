import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid } from "./types";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  writeSemanticMemory,
  writeEpisodicMemory,
  updateProceduralMemory,

  checkBudget,
} from "./shared";

// ═══════════════════════════════════════════════════
// CRO LAB — Conversion Optimization Tools
// ═══════════════════════════════════════════════════

export const croLabTools = {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  writeSemanticMemory,
  writeEpisodicMemory,
  updateProceduralMemory,

  checkBudget,

  funnelAnalyzer: createTool({
    description: "Analyze a conversion funnel and identify drop-off points, friction, and optimization opportunities.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      funnelName: z.string().describe("Name of the funnel to analyze"),
      stages: z.array(z.object({
        name: z.string(),
        visitors: z.number().optional(),
        conversionRate: z.number().optional(),
        dropOffReason: z.string().optional(),
      })).describe("Funnel stages with metrics"),
    }),
    execute: async (_ctx, input) => {
      try {
        const analysis = {
          biggestDropOff: input.stages.reduce((max, stage, i) => {
            if (i === 0) return max;
            const prevVisitors = input.stages[i - 1].visitors ?? 0;
            const dropOff = prevVisitors > 0 ? ((prevVisitors - (stage.visitors ?? 0)) / prevVisitors) : 0;
            return dropOff > max.dropOff ? { stage: stage.name, dropOff, index: i } : max;
          }, { stage: "", dropOff: 0, index: -1 }),
          recommendations: [
            "Agent should analyze each stage for friction",
            "Agent should identify the biggest drop-off point",
            "Agent should recommend A/B tests for the worst-performing stage",
          ],
        };

        return { success: true, analysis };
      } catch (error) {
        console.error(`[funnelAnalyzer] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  abTestDesigner: createTool({
    description: "Design an A/B test with hypothesis, variables, sample size, duration, and success metrics.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      pageName: z.string().describe("Page or element to test"),
      hypothesis: z.string().describe("If/Then/Because hypothesis"),
      variables: z.array(z.string()).describe("Variables to test"),
      baselineConversion: z.number().describe("Current conversion rate (0-1)"),
      minimumDetectableEffect: z.number().describe("Minimum detectable effect (0-1)"),
      traffic: z.number().describe("Daily visitors"),
      confidenceLevel: z.number().optional().describe("Confidence level (default 0.95)"),
    }),
    execute: async (_ctx, input) => {
      try {
        const confidence = input.confidenceLevel ?? 0.95;
        const zScore = confidence === 0.95 ? 1.96 : confidence === 0.99 ? 2.576 : 1.645;
        const p1 = input.baselineConversion;
        const p2 = p1 + input.minimumDetectableEffect;
        const pooledP = (p1 + p2) / 2;
        const n = Math.ceil(
          (2 * Math.pow(zScore, 2) * pooledP * (1 - pooledP)) / Math.pow(p1 - p2, 2)
        );
        const days = Math.ceil(n / input.traffic);

        return {
          success: true,
          sampleSize: n,
          durationDays: days,
          confidenceLevel: confidence,
          variables: input.variables,
          hypothesis: input.hypothesis,
          note: `Test needs ${n} visitors per variant (${days} days at ${input.traffic}/day traffic).`,
        };
      } catch (error) {
        console.error(`[abTestDesigner] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  landingPageAudit: createTool({
    description: "Audit a landing page for conversion optimization. Checks headline, CTA, social proof, form fields, trust signals, and page speed.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      pageUrl: z.string().describe("URL of the landing page"),
      pageContent: z.string().optional().describe("Page content or screenshot description"),
      goals: z.array(z.string()).describe("Conversion goals for this page"),
    }),
    execute: async (_ctx, input) => {
      try {
        const checklist = [
          { category: "Headline", checks: ["Clear value proposition", "Matches ad/CTA intent", "Specific, not generic"] },
          { category: "CTA", checks: ["One primary action", "Contrasting color", "Action-oriented text", "Above the fold"] },
          { category: "Social Proof", checks: ["Testimonials", "Logos", "Numbers/stats", "Reviews"] },
          { category: "Form Fields", checks: ["Minimum fields", "Clear labels", "Inline validation", "Progress indicator"] },
          { category: "Trust Signals", checks: ["Security badges", "Privacy policy", "Contact info", "Guarantee"] },
          { category: "Page Speed", checks: ["<3s load time", "Mobile optimized", "Images compressed", "No render-blocking"] },
        ];

        return {
          success: true,
          checklist,
          goals: input.goals,
          recommendations: "Agent should identify the top 3 issues and prioritize by impact/ease",
        };
      } catch (error) {
        console.error(`[landingPageAudit] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  formOptimizer: createTool({
    description: "Optimize a form for conversions. Reduce fields, improve microcopy, add progress indicators.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      formName: z.string().describe("Name of the form"),
      currentFields: z.array(z.string()).describe("Current form field names"),
      conversionRate: z.number().optional().describe("Current form conversion rate (0-1)"),
      abandonmentPoint: z.string().optional().describe("Where users drop off"),
    }),
    execute: async (_ctx, input) => {
      try {
        const optimizations = [
          { tactic: "Reduce fields", impact: "High", detail: "Remove non-essential fields. Each field reduces conversion ~10%." },
          { tactic: "Multi-step form", impact: "High", detail: "Break long forms into 2-3 steps with progress bar." },
          { tactic: "Inline validation", impact: "Medium", detail: "Validate in real-time, not on submit." },
          { tactic: "Microcopy", impact: "Medium", detail: "Add helper text below fields explaining why you need the info." },
          { tactic: "Social proof near CTA", impact: "Medium", detail: `\"${input.currentFields.length} fields takes less than 2 minutes\" or \"Join 10,000+ users\"` },
          { tactic: "Autofill", impact: "Low", detail: "Enable browser autofill for common fields." },
        ];

        return {
          success: true,
          currentFields: input.currentFields,
          recommendedFields: input.currentFields.slice(0, Math.max(3, Math.floor(input.currentFields.length * 0.6))),
          optimizations,
          estimatedImprovement: "Agent should estimate based on current conversion rate and recommended changes",
        };
      } catch (error) {
        console.error(`[formOptimizer] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  iceScorer: createTool({
    description: "Score an experiment idea using ICE (Impact, Confidence, Ease). Returns ICE score and prioritization.",
    inputSchema: z.object({
      workspaceId: z.string().describe("Workspace ID"),
      experimentName: z.string().describe("Name of the experiment"),
      impact: z.number().min(1).max(10).describe("Impact score (1-10)"),
      confidence: z.number().min(1).max(10).describe("Confidence score (1-10)"),
      ease: z.number().min(1).max(10).describe("Ease score (1-10)"),
    }),
    execute: async (_ctx, input) => {
      try {
        const iceScore = (input.impact + input.confidence + input.ease) / 3;
        const priority = iceScore >= 7 ? "High" : iceScore >= 5 ? "Medium" : "Low";

        return {
          success: true,
          experimentName: input.experimentName,
          iceScore: Math.round(iceScore * 10) / 10,
          priority,
          breakdown: {
            impact: input.impact,
            confidence: input.confidence,
            ease: input.ease,
          },
          recommendation: iceScore >= 7 ? "Run this experiment next" : iceScore >= 5 ? "Queue for next sprint" : "Deprioritize or refine hypothesis",
        };
      } catch (error) {
        console.error(`[iceScorer] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};
