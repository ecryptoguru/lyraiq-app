/**
 * ═══ INPUT LENGTH VALIDATION ═══
 *
 * Convex schema doesn't support .max() in v1.39.x, so we validate
 * input lengths at the mutation level using these utilities.
 *
 * Usage:
 *   validateInputLength(args, { productName: 200, productOneLiner: 500 });
 *   // Throws if any field exceeds its max length
 *
 *   truncateInput(args, { content: 100000 });
 *   // Truncates fields that exceed max length instead of throwing
 */

export const INPUT_LENGTH_LIMITS: Record<string, Record<string, number>> = {
  workspaces: {
    name: 100,
    slug: 50,
    timezone: 50,
    telegramChatId: 100,
  },
  brandContext: {
    productName: 200,
    productOneLiner: 500,
    positioningStatement: 2000,
    brandVoice: 5000,
    language: 10,
  },
  contentDrafts: {
    content: 100000,
    rejectionReason: 2000,
  },
  approvalQueue: {
    feedbackText: 2000,
  },
  briefs: {
    title: 200,
    objective: 2000,
  },
  campaigns: {
    name: 200,
    objective: 2000,
  },
  memory: {
    content: 50000,
    summary: 2000,
    lesson: 2000,
    source: 500,
  },
  knowledgebase: {
    fileName: 500,
    fileType: 50,
  },
  complianceChecks: {
    verdict: 20,
  },
};

/**
 * Validate that string fields don't exceed their maximum length.
 * Throws an error with the field name and limit if exceeded.
 */
export function validateInputLength(
  args: Record<string, unknown>,
  limits: Record<string, number>,
): void {
  for (const [field, maxLength] of Object.entries(limits)) {
    const value = args[field];
    if (typeof value === "string" && value.length > maxLength) {
      throw new Error(
        `Input validation error: "${field}" exceeds maximum length of ${maxLength} characters (got ${value.length}).`,
      );
    }
  }
}

/**
 * Truncate string fields that exceed their maximum length.
 * Returns a new object with truncated values.
 */
export function truncateInput(
  args: Record<string, unknown>,
  limits: Record<string, number>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...args };
  for (const [field, maxLength] of Object.entries(limits)) {
    const value = args[field];
    if (typeof value === "string" && value.length > maxLength) {
      result[field] = value.substring(0, maxLength);
    }
  }
  return result;
}