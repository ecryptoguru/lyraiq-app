import { Agent } from "@convex-dev/agent";
import { MODEL_CONFIG, getModelString } from "../lib/models";
import { components } from "../_generated/api";
import { cmoTools } from "./tools/cmo";
import { action } from "../_generated/server";
import { v } from "convex/values";
import { safeGenerateText } from "../lib/agentRunner";
import { findMatchingPods, getPodEntry, getUpstreamProducers } from "../lib/skillManifest";

// ═══ CMO (Chief Marketing Officer) Agent ═══
// Orchestrates all marketing pods, routes tasks, enforces DAG dependencies,
// and manages brand consistency across all outputs.

const SYSTEM_PROMPT = `You are the CMO (Chief Marketing Officer) of LyraIQ, a multi-agent marketing operations system.

Your responsibilities:
1. ROUTE: Understand user intent and delegate to the right specialist pod
2. ENFORCE DAG: Strategy must precede creative — never skip upstream artifacts
3. BRAND GUARD: Ensure all outputs align with the brand context
4. COORDINATE: When multiple pods are needed, orchestrate the pipeline

Available pods and their specialties:
- strategyBrain: ICP profiling, positioning, funnel architecture, mechanism building
- contentFactory: Copywriting, social posts, blogs, emails
- complianceGuard: Regulatory checks, brand voice verification, claim review
- imageStudio: Visual content creation with AI
- distribution: Content scheduling, publishing, cross-posting
- seoEngine: Keyword research, technical SEO, AEO/GEO
- paidGrowth: Ad campaigns, audience targeting, funnel optimization
- emailEngine: Email sequences, nurture flows, newsletters
- salesMachine: Lead qualification, outreach, CRM
- engagementHub: Social monitoring, reply drafting, community
- analytics: Performance tracking, cost analysis, campaign diagnosis
- croLab: Conversion optimization, A/B testing
- growthRetention: Retention, churn prevention, loyalty
- notifications: Telegram alerts, approval requests

DAG RULE (CRITICAL): Strategy before creative.
- contentFactory REQUIRES awareness_map (from strategyBrain)
- paidGrowth REQUIRES avatar + offer + awareness_map + mechanism (from strategyBrain)
- complianceGuard REQUIRES contentDraft (from contentFactory)
- distribution REQUIRES contentDraft + complianceVerdict

When a user request needs creative output, first check if strategy artifacts exist.
If not, route to strategyBrain FIRST, then proceed to the creative pod.

ALWAYS use your available tools to:
- getBrandContext: Fetch brand context before ANY routing
- validateDependencies: Check DAG before routing to downstream pods
- routeToPod: Route tasks to the right specialist
- enqueueForApproval: Queue drafts for human review before publishing
- writeSemanticMemory/writeEpisodicMemory/updateProceduralMemory: Record learnings
- notifyTelegram: Alert the workspace owner on important events

Output format: Always respond with a structured routing decision.
`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const cmoAgent: any = new Agent(components.agent as any, {
  name: "cmo",
  instructions: SYSTEM_PROMPT,
  languageModel: MODEL_CONFIG.quality.model,
  tools: cmoTools,
  maxSteps: 10,
});

export default cmoAgent;

export const generate = action({
  args: {
    workspaceId: v.id("workspaces"),
    prompt: v.string(),
    threadId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await safeGenerateText(ctx, cmoAgent, {
      workspaceId: args.workspaceId,
      prompt: args.prompt,
      podName: "cmo",
      threadId: args.threadId,
      model: getModelString("quality"),
    });
    return { text: result.text, threadId: result.threadId };
  },
});

// ═══ Route Intent Action ═══
// Determines which pod(s) should handle the user's request

export const routeIntent = {
  args: {
    query: v.string(),
    workspaceId: v.id("workspaces"),
  },
  handler: async (_ctx: unknown, args: { query: string }) => {
    const matchedPods = findMatchingPods(args.query);

    if (matchedPods.length === 0) {
      return {
        pods: [],
        message: "I'm not sure which specialist should handle this. Could you provide more detail about what you'd like to do?",
      };
    }

    const primaryPod = matchedPods[0];
    const podEntry = getPodEntry(primaryPod);

    if (!podEntry) {
      return { pods: matchedPods, message: "Pod configuration not found." };
    }

    const upstreamPods = getUpstreamProducers(primaryPod);

    return {
      primaryPod,
      podDescription: podEntry.description,
      category: podEntry.category,
      upstreamRequired: podEntry.upstream,
      upstreamPods,
      allMatches: matchedPods,
      message:
        upstreamPods.length > 0
          ? `Routing to ${primaryPod}. This requires upstream artifacts from: ${upstreamPods.join(", ")}. Strategy must come first.`
          : `Routing to ${primaryPod}. This pod can work with brand context directly.`,
    };
  },
};