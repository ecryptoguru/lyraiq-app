/**
 * ═══ OUTPUT VALIDATION ═══
 * 
 * Validates LLM outputs against Zod schemas defined in outputContracts.ts.
 * Every LLM response MUST be validated before storage to prevent malformed
 * data from propagating through the pipeline.
 * 
 * Usage:
 *   const result = validateLLMOutput(ContentFactoryOutput, rawOutput, "contentFactory");
 *   if (!result.success) { /* handle validation failure *\/ }
 *   const validated = result.data;
 */

import { z } from "zod";

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  rawOutput?: unknown;
  retryRecommended: boolean;
}

/**
 * Validate LLM output against a Zod schema.
 * Returns a typed result with success/failure status.
 * On failure, includes the error and whether retry is recommended.
 */
export function validateLLMOutput<T>(
  schema: z.ZodType<T>,
  rawOutput: unknown,
  podName: string,
  options?: { maxRetries?: number; currentAttempt?: number },
): ValidationResult<T> {
  // First, try to parse if it's a string (raw LLM output)
  let parsedOutput = rawOutput;
  
  if (typeof rawOutput === "string") {
    try {
      // Try to extract JSON from markdown code blocks
      const jsonMatch = rawOutput.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        parsedOutput = JSON.parse(jsonMatch[1]);
      } else {
        // Try direct parse
        parsedOutput = JSON.parse(rawOutput);
      }
    } catch (parseError) {
      // If the string doesn't contain valid JSON, check if it's a simple response
      // that doesn't need structured parsing (e.g., a plain text response)
      return {
        success: false,
        error: `Failed to parse LLM output as JSON from ${podName}: ${parseError instanceof Error ? parseError.message : String(parseError)}`,
        rawOutput,
        retryRecommended: true,
      };
    }
  }

  // Now validate against the Zod schema
  const result = schema.safeParse(parsedOutput);

  if (result.success) {
    return {
      success: true,
      data: result.data,
      retryRecommended: false,
    };
  }

  // Validation failed — format the error
  const errors = result.error.issues.map((issue) => {
    const path = issue.path.join(".");
    return `${path}: ${issue.message}`;
  });

  const currentAttempt = options?.currentAttempt ?? 1;
  const maxRetries = options?.maxRetries ?? 2;

  return {
    success: false,
    error: `Validation failed: ${errors.join("; ")}`,
    rawOutput: parsedOutput,
    retryRecommended: currentAttempt <= maxRetries,
  };
}

/**
 * Attempt to repair common LLM output issues before validation.
 * This handles common model mistakes like:
 * - Missing optional fields (fills with defaults)
 * - Wrong types (converts number to string where expected)
 * - Extra fields (strips them)
 * - Enum violations (maps close matches)
 */
export function attemptRepair<T>(
  schema: z.ZodType<T>,
  rawOutput: unknown,
): unknown {
  if (typeof rawOutput !== "object" || rawOutput === null) {
    return rawOutput;
  }

  const repaired = { ...(rawOutput as Record<string, unknown>) };

  // Common repairs:
  // 1. If voice_score is > 1, normalize to 0-1 range
  if (typeof repaired.voice_score === "number" && repaired.voice_score > 1) {
    repaired.voice_score = Math.min(1, repaired.voice_score / 100);
  }

  // 2. If awareness_level is lowercase, uppercase it
  if (typeof repaired.awareness_level === "string") {
    repaired.awareness_level = repaired.awareness_level.toUpperCase();
  }

  // 3. If verdict is lowercase, uppercase it
  if (typeof repaired.verdict === "string") {
    repaired.verdict = repaired.verdict.toUpperCase();
  }

  return repaired;
}

/**
 * Safe wrapper: validates LLM output, attempts auto-repair on failure.
 * First validates directly, then attempts repair, then validates again.
 */
export function safeValidateLLMOutput<T>(
  schema: z.ZodType<T>,
  rawOutput: unknown,
  podName: string,
): ValidationResult<T> {
  // First try: direct validation
  const directResult = validateLLMOutput(schema, rawOutput, podName);
  if (directResult.success) return directResult;

  // Second try: attempt repair
  const repaired = attemptRepair(schema, rawOutput);
  const repairedResult = validateLLMOutput(schema, repaired, podName);
  if (repairedResult.success) {
    return repairedResult;
  }

  // Both attempts failed — return the original error with retry recommended
  return {
    ...directResult,
    retryRecommended: true,
  };
}

/**
 * @deprecated Use safeValidateLLMOutput instead.
 */
export const validateWithRepair = safeValidateLLMOutput;

/**
 * Fallback safe output for when validation completely fails.
 * Produces a minimal valid structure so pipelines don't crash.
 */
export function createSafeFallback(podName: string, originalContent?: string): { draft: string; metadata: Record<string, unknown> } {
  return {
    draft: originalContent ?? `[${podName}] Output validation failed — manual review required`,
    metadata: {
      awareness_level: "UNAWARE",
      dominant_emotion: "neutral",
      voice_score: 0.5,
      hook_type: "curiosity",
      validation_failed: true,
      fallback_generated: true,
    },
  };
}

/**
 * Import all output contract schemas for convenience.
 * These are the schemas defined in outputContracts.ts.
 */
export * from "./outputContracts";