/**
 * ═══ PII SCRUBBING UTILITY ═══
 *
 * Removes personally identifiable information from content before
 * storing in memory, traces, or logs. This is essential for GDPR/DPDP
 * compliance and prevents PII leakage through prompts, episodic memory,
 * or agent traces.
 *
 * Usage:
 *   const safe = scrubPII(userInput);
 *   const safe = scrubPIIBrandContext(brandBrain);
 */

// PII patterns to detect and redact
const PII_PATTERNS: Array<{ pattern: RegExp; label: string; replacement: string }> = [
  // Email addresses
  { pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, label: "email", replacement: "[EMAIL]" },
  // Phone numbers (international format, requires at least 10 digits)
  { pattern: /(\+?1?\s*\(?[2-9]\d{2}\)?\s*-?\s*[2-9]\d{2}\s*-?\s*\d{4})/g, label: "phone", replacement: "[PHONE]" },
  // Credit card numbers
  { pattern: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g, label: "credit_card", replacement: "[CARD]" },
  // SSN (US) — requires XXX-XX-XXXX format (dashes, no spaces) to avoid matching dates
  { pattern: /\b\d{3}-\d{2}-\d{4}\b/g, label: "ssn", replacement: "[SSN]" },
  // Aadhaar (India)
  { pattern: /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, label: "aadhaar", replacement: "[AADHAAR]" },
  // IP addresses
  { pattern: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, label: "ip_address", replacement: "[IP]" },
  // URLs that might contain tokens/keys
  { pattern: /https?:\/\/[^\s]*(?:api[_-]?key|token|secret|password|auth)[^\s]*/gi, label: "sensitive_url", replacement: "[REDACTED_URL]" },
  // API keys (common formats)
  { pattern: /(?:sk|pk|pk_live|pk_test|api[_-]?key)[_-][a-zA-Z0-9]{20,}/g, label: "api_key", replacement: "[API_KEY]" },
  // Bearer tokens
  { pattern: /Bearer\s+[a-zA-Z0-9\-._~+/]+=*/g, label: "bearer_token", replacement: "[BEARER_TOKEN]" },
  // Street addresses (rough heuristic)
  { pattern: /\d+\s+[A-Z][a-zA-Z\s]+(?:Street|St|Avenue|Ave|Boulevard|Blvd|Road|Rd|Lane|Ln|Drive|Dr|Court|Ct|Place|Pl)[.,]?\s*(?:[A-Za-z]+)?\s*(?:Apt|Unit|#\d+)?/gi, label: "address", replacement: "[ADDRESS]" },
];

// Names that might appear in "Dear <Name>" patterns
const NAME_PATTERN = /(?:Dear|Hi|Hello|Hey)\s+[A-Z][a-zA-Z]+(?=[,\s!])/g;

/**
 * Scrub PII from a text string. Replaces detected PII with redacted labels.
 * Returns the scrubbed string and a list of what was detected.
 */
export function scrubPII(input: string): { scrubbed: string; detected: Array<{ type: string; count: number }> } {
  if (!input || typeof input !== "string") {
    return { scrubbed: input ?? "", detected: [] };
  }

  let result = input;
  const detected: Array<{ type: string; count: number }> = [];

  for (const { pattern, label, replacement } of PII_PATTERNS) {
    const matches = result.match(pattern);
    if (matches && matches.length > 0) {
      detected.push({ type: label, count: matches.length });
      result = result.replace(pattern, replacement);
    }
  }

  return { scrubbed: result, detected };
}

/**
 * Recursively walk an object and scrub PII from every string value found.
 * This covers nested objects, arrays, and top-level string fields.
 */
function scrubStringRecursive(value: unknown): { result: unknown; piiDetected: boolean; detectedTypes: string[] } {
  if (typeof value === "string") {
    const { scrubbed, detected } = scrubPII(value);
    return {
      result: scrubbed,
      piiDetected: detected.length > 0,
      detectedTypes: detected.map((d) => d.type),
    };
  }

  if (Array.isArray(value)) {
    let anyPii = false;
    const allDetected: string[] = [];
    const mapped = value.map((item) => {
      const { result, piiDetected, detectedTypes } = scrubStringRecursive(item);
      if (piiDetected) anyPii = true;
      allDetected.push(...detectedTypes);
      return result;
    });
    return { result: mapped, piiDetected: anyPii, detectedTypes: allDetected };
  }

  if (value !== null && typeof value === "object") {
    let anyPii = false;
    const allDetected: string[] = [];
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const { result, piiDetected, detectedTypes } = scrubStringRecursive(v);
      if (piiDetected) anyPii = true;
      allDetected.push(...detectedTypes);
      obj[k] = result;
    }
    return { result: obj, piiDetected: anyPii, detectedTypes: allDetected };
  }

  return { result: value, piiDetected: false, detectedTypes: [] };
}

/**
 * Scrub PII from brand context data before it gets stored or assembled into prompts.
 * Recursively scrubs ALL string values in the object, including nested arrays
 * and objects (valueProps, differentiators, complianceRules, objections, etc.).
 */
export function scrubPIIBrandContext(brandBrain: Record<string, unknown>): {
  scrubbed: Record<string, unknown>;
  piiDetected: boolean;
  detectedTypes: string[];
} {
  if (!brandBrain) {
    return { scrubbed: {}, piiDetected: false, detectedTypes: [] };
  }

  const { result, piiDetected, detectedTypes } = scrubStringRecursive(brandBrain);

  return {
    scrubbed: result as Record<string, unknown>,
    piiDetected,
    detectedTypes: Array.from(detectedTypes),
  };
}

/**
 * Scrub PII from episodic memory summaries before storage.
 * This is the most common PII leak vector — user task descriptions
 * often contain emails, names, and other PII.
 */
export function scrubEpisodicSummary(summary: string): string {
  const { scrubbed } = scrubPII(summary);
  return scrubbed;
}

/**
 * Log PII detection events for audit trail.
 * Returns a metadata object suitable for episodic memory storage.
 */
export function createPIIAuditMetadata(
  detectedTypes: string[],
  source: string,
): Record<string, unknown> {
  if (detectedTypes.length === 0) return {};
  return {
    piiDetection: true,
    piiTypes: detectedTypes,
    piiSource: source,
    piiScrubbedAt: Date.now(),
  };
}