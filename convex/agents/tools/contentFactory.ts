// eslint-disable-next-line @typescript-eslint/ban-ts-comment -- TS2589 type instantiation depth from @convex-dev/agent createTool patterns
// @ts-nocheck
import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid } from "./types";

import {
  getBrandContext,
  getCampaignArtifacts,
  writeSemanticMemory,
  writeEpisodicMemory,
  writeAgentTrace,
  createContentDraft,
  enqueueForApproval,
} from "./shared";

// ═══════════════════════════════════════════════════
// CONTENT FACTORY — Creative Production Tools
// ═══════════════════════════════════════════════════

export const contentFactoryTools = {
  // ─── Shared Context ───
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  writeSemanticMemory,
  writeEpisodicMemory,

  // ─── Content Creation ───
  createContentDraft,
  enqueueForApproval,

  // ─── Awareness Classification ───
  awarenessClassifier: createTool({
    description: "Classify target audience by Eugene Schwartz's 5 awareness stages. Returns messaging rules per stage.",
    inputSchema: z.object({
      audienceDescription: z.string().describe("Description of target audience or content context"),
    }),
    execute: async (_ctx, input) => {
      try {
        const stages = [
          { level: "UNAWARE", description: "Doesn't know they have a problem", messagingRule: "Lead with problem awareness. No product mentions." },
          { level: "PROBLEM_AWARE", description: "Knows the problem, not that solutions exist", messagingRule: "Agitate the problem. Hint at a new way." },
          { level: "SOLUTION_AWARE", description: "Knows solutions exist, doesn't know about yours", messagingRule: "Present unique mechanism. Differentiate from competitors." },
          { level: "PRODUCT_AWARE", description: "Knows about your product, hasn't bought", messagingRule: "Strengthen mechanism. Overcome objections. Social proof." },
          { level: "MOST_AWARE", description: "Knows your product and is close to buying", messagingRule: "Direct offer. Urgency. Clear CTA. Risk reversal." },
        ];
        return { success: true, stages, note: "Agent should select the best matching stage based on audience context and apply corresponding messaging rules." };
      } catch (error) {
        console.error(`[awarenessClassifier] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  // ─── Objection Crushing ───
  objectionCrusher: createTool({
    description: "Map 5 objection categories (Price, Time, Trust, Complexity, Past failures) with Logic/Proof/Emotion counter-arguments per objection.",
    inputSchema: z.object({
      productName: z.string().describe("Product or service name"),
      objections: z.array(z.object({
        category: z.enum(["price", "time", "trust", "complexity", "past_failures"]),
        objection: z.string().describe("The specific objection"),
      })).describe("List of objections with their categories"),
      proofPoints: z.optional(z.array(z.string())).describe("Available proof points from brand context"),
    }),
    execute: async (_ctx, input) => {
      try {
        const counterStrategies: Record<string, string> = {
          price: "Reframe as investment. Compare to cost of inaction. Payment plans. ROI calculation.",
          time: "Show time-to-value. Demonstrate quick wins. Remove setup friction. Time-boxed guarantees.",
          trust: "Social proof. Case studies. Money-back guarantee. Authority endorsements. Transparency.",
          complexity: "Show 3-step simplicity. Onboarding preview. Done-for-you options. Demo walkthrough.",
          past_failures: "Acknowledge past disappointments honestly. Show what's different this time. Mechanism explanation. Proof of change.",
        };
        return {
          success: true,
          objections: input.objections.map((o) => ({
            ...o,
            counterStrategy: counterStrategies[o.category],
            structure: { logic: "Rational argument", proof: input.proofPoints?.[0] ?? "Use brand proof points", emotion: "Emotional resonance hook" },
          })),
          note: "Agent should expand these counter-strategies into specific copy based on brand context.",
        };
      } catch (error) {
        console.error(`[objectionCrusher] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  // ─── Headline Matrix ───
  headlineMatrix: createTool({
    description: "Generate 25 headlines across 7 types: Curiosity, Specificity, Proof, Urgency, Contrarian, Mechanism, Identity.",
    inputSchema: z.object({
      productContext: z.string().describe("Product/service description"),
      awarenessLevel: z.enum(["UNAWARE", "PROBLEM_AWARE", "SOLUTION_AWARE", "PRODUCT_AWARE", "MOST_AWARE"]).describe("Target awareness level"),
    }),
    execute: async (_ctx, input) => {
      try {
        const typeGuide: Record<string, string> = {
          curiosity: "Open a curiosity gap — make them need to know more",
          specificity: "Use specific numbers, dates, or details",
          proof: "Lead with a result, case study, or data point",
          urgency: "Time-limited or scarcity-driven",
          contrarian: "Challenge common belief or approach",
          mechanism: "Introduce a new mechanism or method",
          identity: "Speak to who they are or want to become",
        };
        return {
          success: true,
          headlineTypes: Object.entries(typeGuide).map(([type, guide]) => ({
            type,
            guide,
            awarenessFit: input.awarenessLevel,
            promptNote: `Generate 3-4 ${type} headlines for the ${input.awarenessLevel} audience about: ${input.productContext}`,
          })),
          totalTarget: 25,
          note: "Agent should generate headlines following these type guides, adapted to the awareness level and brand voice.",
        };
      } catch (error) {
        console.error(`[headlineMatrix] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  // ─── Ad Angle Multiplier ───
  adAngleMultiplier: createTool({
    description: "Generate 10-15 ad angles across 6 types: Pain, Desire, Proof, Identity, Contrarian, Urgency.",
    inputSchema: z.object({
      productContext: z.string().describe("Product/service description"),
      avatar: z.string().describe("Target ICP/avatar description"),
    }),
    execute: async (_ctx, input) => {
      try {
        const angleTypes = [
          { type: "pain", description: "Lead with the core pain point. Agitate before offering relief." },
          { type: "desire", description: "Paint the dream outcome. Show transformation." },
          { type: "proof", description: "Results-based angle. Data, testimonials, case studies." },
          { type: "identity", description: "Appeal to who they are or aspire to become." },
          { type: "contrarian", description: "Challenge the mainstream approach. Position as the insider truth." },
          { type: "urgency", description: "Time or scarcity driven. Act now or miss out." },
        ];
        return {
          success: true,
          angles: angleTypes.map((at) => ({
            ...at,
            promptNote: `Generate 2-3 ${at.type} angles targeting ${input.avatar} for: ${input.productContext}`,
          })),
          totalTarget: 15,
          note: "Agent should expand angles into full ad copy variants based on brand voice and awareness level.",
        };
      } catch (error) {
        console.error(`[adAngleMultiplier] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};