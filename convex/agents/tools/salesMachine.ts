import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import { internal } from "../../_generated/api";
import { wid, tid } from "./types";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
} from "./shared";

// ═══════════════════════════════════════════════════
// SALES MACHINE — Lead Qualification & Outreach Tools
// ═══════════════════════════════════════════════════

export const salesMachineTools = {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,

  leadQualifier: createTool({
    description: "Score and qualify leads based on ICP match and engagement signals. Returns 1-10 score with BANT/MEDDIC assessment.",
    inputSchema: z.object({
      contactData: z.object({
        name: z.string().optional(),
        company: z.string().optional(),
        title: z.string().optional(),
        industry: z.string().optional(),
        source: z.string().optional(),
        engagementSignals: z.array(z.string()).optional(),
      }).describe("Contact data for scoring"),
      icpCriteria: z.string().describe("ICP criteria description from strategy brain avatar"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          scoringModel: "Agent should evaluate: Budget, Authority, Need, Timeline (BANT) + Metrics, Economic Buyer, Decision Criteria, Decision Process, Identify Pain, Champion (MEDDIC)",
          icpMatch: "Agent should score 1-10 based on ICP alignment",
          engagementScore: "Agent should factor in engagement signals (website visits, email opens, content downloads)",
          recommendation: "Agent should recommend: cold (1-3), warm (4-6), hot (7-8), or priority (9-10)",
        };
      } catch (error) {
        console.error(`[leadQualifier] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  crmUpdater: createTool({
    description: "Update CRM contact records and pipeline stages. Creates or updates contact data.",
    inputSchema: z.object({
      workspaceId: z.string(),
      contactId: z.string().optional().describe("Existing contact ID, or omit to create new"),
      name: z.string().optional(),
      email: z.string().optional(),
      company: z.string().optional(),
      title: z.string().optional(),
      source: z.enum(["cold_outreach", "inbound", "import", "partner", "referral"]).optional(),
      leadScore: z.number().optional(),
      status: z.enum(["new", "contacted", "responded", "qualified", "converted", "unqualified"]).optional(),
      tags: z.array(z.string()).optional(),
    }),
    execute: async (ctx, input) => {
      try {
        // ToolCtx doesn't expose db directly — use internal mutation via runMutation
        // or cast to any for direct db access (safe — this is an internal action context)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- ToolCtx doesn't expose db; internal action context is safe
        const db = (ctx as any).db;
        if (input.contactId) {
          // Update existing contact
          const updates: Record<string, unknown> = {};
          if (input.name) updates.name = input.name;
          if (input.email) updates.email = input.email;
          if (input.company) updates.company = input.company;
          if (input.title) updates.title = input.title;
          if (input.leadScore) updates.leadScore = input.leadScore;
          if (input.status) updates.status = input.status;
          if (input.tags) updates.tags = input.tags;
          updates.lastContactedAt = Date.now();

          await db.patch(tid<"contacts">(input.contactId), updates);
          return { success: true, updated: true, contactId: input.contactId };
        }

        // Create new contact
        const id = await db.insert("contacts", {
          workspaceId: wid(input.workspaceId),
          name: input.name ?? "",
          email: input.email,
          company: input.company,
          title: input.title,
          source: input.source ?? "cold_outreach",
          leadScore: input.leadScore ?? 0,
          status: input.status ?? "new",
          tags: input.tags ?? [],
          createdAt: Date.now(),
        });
        return { success: true, created: true, contactId: id };
      } catch (error) {
        console.error(`[crmUpdater] Error:`, error);
        return {
          success: false,
          error: error instanceof Error ? error.message : String(error),
          contactId: input.contactId,
          workspaceId: input.workspaceId,
        };
      }
    },
  }),

  coldDmOutreach: createTool({
    description: "Draft personalized cold outreach DMs based on ICP research. Must demonstrate research and relevance.",
    inputSchema: z.object({
      targetAvatar: z.string().describe("Target avatar description"),
      offer: z.string().describe("The offer or value proposition"),
      platform: z.enum(["linkedin", "x", "email"]).describe("Outreach platform"),
      researchContext: z.string().describe("What we know about this specific target"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          platform: input.platform,
          outreach: "Agent should draft a personalized message demonstrating research and relevance",
          rules: [
            "Never spray-and-pray — every DM must reference specific research",
            "Lead with value, not with your product",
            "One clear CTA per message",
            "Match awareness level (most cold targets are UNAWARE or PROBLEM_AWARE)",
            "Personalization > template — 5 minutes of research per prospect",
          ],
          platformConstraints: {
            linkedin: "300 characters connection, longer once connected",
            x: "280 characters DM limit (unverified accounts)",
            email: "125 characters subject, no length limit body",
          }[input.platform],
        };
      } catch (error) {
        console.error(`[coldDmOutreach] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  replyHandler: createTool({
    description: "Handle responses to outreach messages. Classifies intent and drafts appropriate follow-up.",
    inputSchema: z.object({
      replyContent: z.string().describe("The reply received from prospect"),
      conversationContext: z.string().describe("Previous messages in the conversation"),
      platform: z.string().describe("Platform where reply was received"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          intentClassification: "Agent should classify: positive_interest, neutral, objection, question, not_interested, spam",
          suggestedResponse: "Agent should draft an appropriate follow-up matching the intent classification",
          nextSteps: "Agent should recommend: book demo, send info, nurture, or disqualify",
        };
      } catch (error) {
        console.error(`[replyHandler] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  demoBooker: createTool({
    description: "Prepare demo booking context with personalized agenda based on prospect data.",
    inputSchema: z.object({
      prospectName: z.string().describe("Prospect name"),
      company: z.string().optional(),
      painPoints: z.array(z.string()).optional().describe("Known pain points"),
      productFit: z.string().optional().describe("How product fits their needs"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          personalizedAgenda: "Agent should create a 15-30 min demo agenda focused on their pain points",
          focusAreas: input.painPoints ?? ["Agent should identify key focus areas"],
          demoFlow: [
            "1. Context setting — confirm their situation",
            "2. 'Show, don't tell' — demonstrate solving their pain",
            "3. Social proof — relevant case study",
            "4. Objection preemption — address known concerns",
            "5. Clear CTA — next step with timeline",
          ],
        };
      } catch (error) {
        console.error(`[demoBooker] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  partnerResearcher: createTool({
    description: "Research potential partner companies for strategic partnerships.",
    inputSchema: z.object({
      icp: z.string().describe("Your ICP description"),
      market: z.string().describe("Target market/industry"),
      partnershipType: z.enum(["co_marketing", "integration", "referral", "reseller", "content"]).describe("Type of partnership sought"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          partnershipType: input.partnershipType,
          searchCriteria: "Agent should identify: complementary (not competing) products, shared audience, mutual value proposition",
          evaluationFramework: [
            "Audience overlap — do they reach our ICP?",
            "Product complementarity — does integration make both stronger?",
            "Brand alignment — values and reputation match?",
            "Partnership readiness — do they have partnership programs?",
            "Mutual value — what do we give, what do we get?",
          ],
          note: "Agent should provide 5-10 partner prospects with reasoning for each.",
        };
      } catch (error) {
        console.error(`[partnerResearcher] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  partnerOutreach: createTool({
    description: "Draft partnership outreach messages emphasizing mutual value.",
    inputSchema: z.object({
      partnerName: z.string().describe("Target partner company name"),
      partnershipType: z.string().describe("Type of partnership"),
      mutualValue: z.string().describe("What both parties gain"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          outreach: "Agent should draft a partnership proposal emphasizing mutual value",
          structure: [
            "1. Personal hook — reference something specific about them",
            "2. Value proposition — what partnership delivers for THEM",
            "3. Social proof — our traction/results",
            "4. Specific ask — clear next step",
            "5. Low-friction CTA — quick call or intro",
          ],
        };
      } catch (error) {
        console.error(`[partnerOutreach] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  affiliateManager: createTool({
    description: "Manage affiliate relationships including commission structure and tracking.",
    inputSchema: z.object({
      workspaceId: z.string(),
      affiliateType: z.enum(["individual", "agency", "influencer", "partner"]).describe("Affiliate type"),
      commissionModel: z.enum(["flat_rate", "percentage", "tiered"]).describe("Commission structure"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          affiliateType: input.affiliateType,
          commissionModel: input.commissionModel,
          structures: {
            flat_rate: "Fixed amount per qualified action (e.g. $50 per signup)",
            percentage: "Percentage of revenue (e.g. 20% of first payment)",
            tiered: "Performance-based tiers (e.g. 15% → 20% → 25% at milestones)",
          },
          tracking: "Unique affiliate links, UTM parameters, cookie duration (typically 30-90 days)",
          note: "Agent should design specific commission structure based on product pricing and margins.",
        };
      } catch (error) {
        console.error(`[affiliateManager] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};