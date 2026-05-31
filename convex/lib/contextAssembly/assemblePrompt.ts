import { buildPrompt } from "../prompts/buildPrompt";
import { getAvoidList } from "../avoidLists";
import { AwarenessLevel } from "../outputContracts";
import { sanitizeUserInput, wrapUserContent, wrapSystemContext, isolatePromptSections } from "../inputSanitization";

// Maximum token budget for assembled prompts (leaving room for output)
// GPT-5.4-mini context window is 128K; reserve ~4K for output and system overhead
const MAX_PROMPT_TOKENS = 120_000;
const TOKENS_PER_CHAR = 4; // Conservative estimate: ~4 chars per token

export interface AssemblePromptInput {
  podName: string;
  skillInstructions: string;
  brandBrain: string;
  proceduralMemory: string;
  campaignArtifacts: string;
  ragReferences: string;
  crossPodReview: string;
  task: string;
  platform?: string;
  awarenessLevel?: AwarenessLevel;
}

export function assemblePrompt(input: AssemblePromptInput): string {
  // ── SECURITY: Sanitize user input task ──
  const { sanitized: sanitizedTask, injectionDetected, warnings } = sanitizeUserInput(input.task);
  
  if (injectionDetected) {
    console.warn(`[assemblePrompt] Injection detected in task for pod "${input.podName}": ${warnings.join("; ")}`);
  }

  const avoids = getAvoidList(input.podName);
  const awarenessNote = input.awarenessLevel
    ? `\n\nTARGET AWARENESS LEVEL: ${input.awarenessLevel}. Match messaging to this stage.`
    : "";

  const platformNote = input.platform
    ? `\n\nPLATFORM: ${input.platform}. Adapt tone, length, and format accordingly.`
    : "";

  // ── SECURITY: Use secure prompt isolation ──
  const result = isolatePromptSections({
    systemPrompt: input.skillInstructions,
    brandBrain: input.brandBrain || undefined,
    proceduralMemory: input.proceduralMemory || undefined,
    campaignArtifacts: input.campaignArtifacts || undefined,
    ragReferences: input.ragReferences || undefined,
    crossPodReview: input.crossPodReview || undefined,
    userTask: sanitizedTask,
    platform: input.platform,
    awarenessLevel: input.awarenessLevel,
  });

  return result;
}

export function assemblePromptWithBlocks(input: {
  podName: string;
  role: string;
  process: string[];
  rules: string[];
  outputDescription: string;
  brandBrain: string;
  proceduralMemory: string;
  campaignArtifacts: string;
  task: string;
  platform?: string;
  awarenessLevel?: AwarenessLevel;
}): string {
  const avoids = getAvoidList(input.podName);

  // ── SECURITY: Sanitize user task ──
  const { sanitized: sanitizedTask, injectionDetected, warnings } = sanitizeUserInput(input.task);
  
  if (injectionDetected) {
    console.warn(`[assemblePromptWithBlocks] Injection detected for pod "${input.podName}": ${warnings.join("; ")}`);
  }

  const corePrompt = buildPrompt({
    role: input.role,
    process: input.process,
    rules: input.rules,
    avoid: avoids,
    outputDescription: input.outputDescription,
  });

  // ── SECURITY: Isolate each context layer ──
  const awarenessNote = input.awarenessLevel
    ? `\n\n## AWARENESS LEVEL: ${input.awarenessLevel}\nMatch all messaging, CTA strength, and content depth to this awareness stage.`
    : "";

  const platformNote = input.platform
    ? `\n\n## PLATFORM: ${input.platform}\nAdapt tone, length, format, and constraints for this platform.`
    : "";

  const contextBlocks = [
    input.brandBrain ? wrapSystemContext(input.brandBrain, "BRAND CONTEXT") : null,
    input.proceduralMemory ? wrapSystemContext(input.proceduralMemory, "LEARNED PATTERNS") : null,
    input.campaignArtifacts ? wrapSystemContext(input.campaignArtifacts, "CAMPAIGN CONTEXT") : null,
  ]
    .filter(Boolean)
    .join("\n\n---\n\n");

  const userTaskSecure = wrapUserContent(sanitizedTask + awarenessNote + platformNote, "USER TASK");

  return [corePrompt, contextBlocks, userTaskSecure]
    .filter(Boolean)
    .join("\n\n===\n\n");
}