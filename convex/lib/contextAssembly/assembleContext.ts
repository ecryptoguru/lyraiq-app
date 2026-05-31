import { Id } from "../../_generated/dataModel";
import { GenericActionCtx } from "convex/server";
import { scrubPII, scrubPIIBrandContext } from "../piiScrubbing";

// Maximum token budget for assembled prompts (leaving room for output)
// GPT-5.4-mini context window is 128K; reserve ~4K for output and system overhead
const MAX_PROMPT_TOKENS = 120_000;

export interface ContextLayer1 {
  skillInstructions: string;
  brandBrain: string;
  proceduralMemory: string;
}

export interface ContextLayer2 {
  campaignArtifacts: string;
  ragReferences: string;
  crossPodReview: string;
}

export interface ContextLayer3 {
  task: string;
  platform: string;
  angle: string;
  realtimeData: string;
}

export interface AssembledContext {
  layer1: ContextLayer1;
  layer2: ContextLayer2;
  layer3: ContextLayer3;
  fullPrompt: string;
  tokenEstimate: number;
}

export function formatBrandBrain(brandBrain: Record<string, unknown>): string {
  // ── PII Scrubbing: Remove PII from brand context before prompt assembly ──
  const { scrubbed, piiDetected } = scrubPIIBrandContext(brandBrain);
  const ctx = piiDetected ? scrubbed : brandBrain;

  const sections: string[] = [
    "## BRAND BRAIN",
    "",
    `Product: ${ctx.productName ?? "Unknown"}`,
    `One-Liner: ${ctx.productOneLiner ?? "Unknown"}`,
    `Positioning: ${ctx.positioningStatement ?? "Unknown"}`,
    `ICP: ${JSON.stringify(ctx.primaryICP ?? {})}`,
    "",
    "### Value Props",
    ...((ctx.valueProps as string[]) ?? []).map((v) => `- ${v}`),
    "",
    "### Differentiators",
    ...((ctx.differentiators as string[]) ?? []).map((d) => `- ${d}`),
    "",
    "### Brand Voice (DOs)",
    `${ctx.brandVoice ?? "Professional yet approachable"}`,
    "",
    "### Brand Voice (DON'Ts)",
    ...((ctx.voiceDoNots as string[]) ?? []).map((d) => `- ${d}`),
    "",
    "### Objections",
    ...((ctx.objections as Array<{ objection: string; response: string }>) ?? []).map(
      (o) => `- ${o.objection} → ${o.response}`,
    ),
    "",
    "### Proof Points",
    ...((ctx.proofPoints as Array<{ type: string; description: string }>) ?? []).map(
      (p) => `- [${p.type}] ${p.description}`,
    ),
    "",
    "### Target Keywords",
    ...((ctx.targetKeywords as Array<{ keyword: string; intent: string; priority: string }>) ?? []).map(
      (k) => `- ${k.keyword} (${k.intent}, ${k.priority})`,
    ),
    "",
    `Updated: ${ctx.updatedAt ?? "Unknown"}`,
  ];

  return sections.join("\n");
}

export function formatProceduralMemory(
  lessons: Array<{ lesson: string; confidence: number; version: number }>,
): string {
  if (lessons.length === 0) return "";

  const version = lessons[0]?.version ?? 0;
  const formatted = lessons
    .map((l) => `- ${l.lesson} (confidence: ${l.confidence})`)
    .join("\n");

  return `## LEARNED PATTERNS (v${version})\n${formatted}`;
}

export function formatCampaignContext(
  artifacts: Array<{ artifactType: string; data: unknown; producedBy: string }>,
  podName: string,
): string {
  const relevantTypes = getRelevantArtifactTypes(podName);
  const filtered = artifacts.filter((a) => relevantTypes.includes(a.artifactType));

  if (filtered.length === 0) return "";

  const sections = filtered.map(
    (a) => `### ${a.artifactType} (by ${a.producedBy})\n${JSON.stringify(a.data, null, 2)}`,
  );

  return `## CAMPAIGN CONTEXT\n${sections.join("\n\n")}`;
}

function getRelevantArtifactTypes(podName: string): string[] {
  const mapping: Record<string, string[]> = {
    contentFactory: ["avatar", "offer", "awareness_map", "mechanism", "objection_map", "campaign_brief"],
    complianceGuard: ["objection_map", "campaign_brief"],
    paidGrowth: ["avatar", "offer", "awareness_map", "mechanism", "headline_set", "angle_set"],
    emailEngine: ["avatar", "offer", "awareness_map", "mechanism"],
    salesMachine: ["avatar", "offer", "mechanism", "objection_map"],
    imageStudio: ["awareness_map", "mechanism", "campaign_brief"],
    strategyBrain: [],
    seoEngine: ["keywordMap"],
    engagementHub: ["avatar", "campaign_brief"],
    growthRetention: ["avatar", "offer"],
  };
  return mapping[podName] ?? [];
}

export function formatReferences(
  references: Array<{ content: string; source: string; score: number }>,
): string {
  if (references.length === 0) return "";

  // ── PII Scrubbing: Remove PII from RAG reference content ──
  const scrubbedReferences = references.map((r) => {
    const { scrubbed } = scrubPII(r.content);
    return { ...r, content: scrubbed };
  });

  const formatted = scrubbedReferences.map((r) => `[${r.source}] (relevance: ${r.score.toFixed(2)})\n${r.content}`).join("\n\n");

  return `## SKILL REFERENCES (loaded on demand)\n${formatted}`;
}

const TOKENS_PER_CHAR = 4; // Conservative: ~4 chars per token

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / TOKENS_PER_CHAR);
}

/**
 * Truncate a context section to fit within a token budget.
 * Uses boundary-aware truncation: sentence boundaries, then word boundaries.
 */
export function truncateToTokenBudget(text: string, maxTokens: number): string {
  const estimatedTokens = estimateTokens(text);
  if (estimatedTokens <= maxTokens) return text;

  const maxChars = maxTokens * TOKENS_PER_CHAR;
  if (text.length <= maxChars) return text;

  // Find the last sentence boundary before maxChars
  const truncated = text.slice(0, maxChars);
  const lastBoundary = Math.max(
    truncated.lastIndexOf('.'),
    truncated.lastIndexOf('!'),
    truncated.lastIndexOf('?'),
    truncated.lastIndexOf('\n'),
  );
  if (lastBoundary > maxChars * 0.8) {
    return truncated.slice(0, lastBoundary + 1) + "\n\n[... content truncated to fit token budget ...]";
  }
  // Fallback: last word boundary
  const lastSpace = truncated.lastIndexOf(' ');
  if (lastSpace > maxChars * 0.8) {
    return truncated.slice(0, lastSpace) + "\n\n[... content truncated to fit token budget ...]";
  }
  return truncated + "\n\n[... content truncated to fit token budget ...]";
}

export async function assembleContext(
  ctx: GenericActionCtx<Record<string, unknown>>,
  workspaceId: Id<"workspaces">,
  podName: string,
  task: string,
  platform?: string,
): Promise<AssembledContext> {
  const [brandBrain, lessons, artifacts] = await Promise.all([
    ctx.runQuery(
      (await import("../../_generated/api")).internal.brandContext.get,
      { workspaceId },
    ),
    ctx.runQuery(
      (await import("../../_generated/api")).internal.memory.queryProcedural.getTopLessons,
      { workspaceId, podName, limit: 5 },
    ),
    ctx.runQuery(
      (await import("../../_generated/api")).internal.campaignArtifacts.listActive,
      { workspaceId },
    ),
  ]);

  // ── Token Budget Enforcement ──
  // Allocate token budgets per layer (estimated):
  // Layer 1 (brand brain + memory): 40% = ~48K tokens
  // Layer 2 (artifacts + RAG): 30% = ~36K tokens
  // Layer 3 (task + platform): 30% = ~36K tokens
  const L1_BUDGET = 48_000;
  const L2_BUDGET = 36_000;
  const L3_BUDGET = 36_000;

  const layer1: ContextLayer1 = {
    skillInstructions: "",
    brandBrain: truncateToTokenBudget(formatBrandBrain(brandBrain as Record<string, unknown>), L1_BUDGET * 0.5),
    proceduralMemory: truncateToTokenBudget(formatProceduralMemory(
      lessons as Array<{ lesson: string; confidence: number; version: number }>,
    ), L1_BUDGET * 0.5),
  };

  const relevantArtifacts = (artifacts as Array<{ artifactType: string; data: unknown; producedBy: string }>).filter(
    (a) => getRelevantArtifactTypes(podName).includes(a.artifactType),
  );

  const layer2: ContextLayer2 = {
    campaignArtifacts: truncateToTokenBudget(formatCampaignContext(relevantArtifacts, podName), L2_BUDGET * 0.6),
    ragReferences: "",
    crossPodReview: "",
  };

  const { sanitized: sanitizedTask, injectionDetected: _ } = sanitizeUserInput(task);

  const layer3: ContextLayer3 = {
    task: sanitizedTask,
    platform: platform ?? "general",
    angle: "",
    realtimeData: "",
  };

  const fullPrompt = [
    layer1.skillInstructions,
    layer1.brandBrain,
    layer1.proceduralMemory,
    layer2.campaignArtifacts,
    layer2.ragReferences,
    layer2.crossPodReview,
    layer3.task,
    layer3.platform ? `Platform: ${layer3.platform}` : "",
  ]
    .filter(Boolean)
    .join("\n\n---\n\n");

  const tokenEstimate = estimateTokens(fullPrompt);

  if (tokenEstimate > MAX_PROMPT_TOKENS) {
    throw new Error("Prompt exceeds maximum token budget");
  }

  return {
    layer1,
    layer2,
    layer3,
    fullPrompt,
    tokenEstimate,
  };
}