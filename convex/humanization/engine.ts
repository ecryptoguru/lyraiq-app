/**
 * ═══ HUMANIZATION ENGINE ═══
 *
 * Pure functions that transform AI-generated content to feel more organic.
 * All functions are deterministic given the same seed inputs, making them
 * safe for Convex's deterministic execution model.
 *
 * Seeded PRNG: Uses a simple hash of workspaceId + timestamp to produce
 * deterministic "randomness" without relying on Math.random(), which would
 * break Convex's determinism guarantees in mutations.
 */

import {
  type TimeOfDay,
  type HookType,
  type HumanizationState,
  type HumanizationConfig,
  HOOK_TYPES,
  DEFAULT_HUMANIZATION_CONFIG,
  PLATFORM_EMOJIS,
} from "./types";

// ═══════════════════════════════════════════════════
// SEEDED PRNG — Deterministic randomness for Convex
// ═══════════════════════════════════════════════════

/**
 * Simple seeded PRNG using a multiplicative congruential generator.
 * Produces a deterministic float in [0, 1) given the same seed.
 */
function seededRandom(seed: number): number {
  const a = 1664525;
  const c = 1013904223;
  const m = 2 ** 32;
  const x = ((seed * a + c) % m + m) % m;
  return x / m;
}

/**
 * Generate a deterministic seed from workspaceId + timestamp.
 * Combines string hash with numeric timestamp for uniqueness per post.
 */
export function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash + char) | 0;
  }
  return Math.abs(hash);
}

export function generateSeed(workspaceId: string, timestamp: number): number {
  return hashString(workspaceId) ^ (Math.floor(timestamp / 60000));
}

/**
 * Get a deterministic random number in [0, 1) for a given key.
 * Each key produces a different random value for the same seed.
 */
function seededRandomForKey(seed: number, key: string): number {
  const combined = seed ^ hashString(key);
  return seededRandom(combined);
}

// ═══════════════════════════════════════════════════
// TIME OF DAY CLASSIFICATION
// ═══════════════════════════════════════════════════

/**
 * Classify a timestamp into a time-of-day period.
 * Uses the hour (0-23) of the provided timestamp.
 */
export function classifyTimeOfDay(timestamp: number): TimeOfDay {
  const hour = new Date(timestamp).getHours();

  if (hour >= 5 && hour < 9) return "earlyMorning";
  if (hour >= 9 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night"; // 21-4
}

// ═══════════════════════════════════════════════════
// HOOK TYPE ROTATION
// ═══════════════════════════════════════════════════

/**
 * Select the next hook type by picking the one used longest ago.
 * If no state exists, uses seeded randomness to pick one.
 *
 * The 6 hook types rotate to prevent repetitive patterns:
 *   question     — "What if everything you knew about X was wrong?"
 *   bold_statement — "X is the most underrated skill in 2025."
 *   story        — "Last week I stumbled on something that changed my approach."
 *   statistic    — "87% of teams that adopt X see a measurable lift."
 *   contrarian   — "Most people think X. They're wrong."
 *   curiosity    — "Here's something most miss about X."
 */
export function selectHookType(state: HumanizationState | null): HookType {
  if (!state || !state.lastHookType) {
    const idx = seededRandom(hashString(state?.workspaceId ?? "default")) % HOOK_TYPES.length;
    return HOOK_TYPES[idx];
  }

  // Pick the hook type used longest ago — simply rotate forward
  const lastIndex = HOOK_TYPES.indexOf(state.lastHookType as HookType);
  if (lastIndex === -1) {
    return HOOK_TYPES[0];
  }

  // Rotate: pick an offset based on state to vary, not just +1
  const offset = (seededRandom(hashString(state.workspaceId + String(state.postsToday))) % (HOOK_TYPES.length - 1)) + 1;
  return HOOK_TYPES[(lastIndex + offset) % HOOK_TYPES.length];
}

// ═══════════════════════════════════════════════════
// HOOK LINE REWRITING
// ═══════════════════════════════════════════════════

const HOOK_TEMPLATES: Record<HookType, (line: string) => string> = {
  question: (line) => {
    // If it already starts with a question, keep it
    if (line.trim().startsWith("?") || /^[A-Z][^.!?]*\?/.test(line.trim())) {
      return line;
    }
    // Convert first sentence to a question
    const firstSentence = line.split(/[.!?]/)[0];
    return `Have you considered this — ${firstSentence.toLowerCase()}? ${line.slice(firstSentence.length + 1).trim()}`;
  },
  bold_statement: (line) => {
    const trimmed = line.trim();
    // Already a bold opener? Keep it
    if (/^(The |This |That |Most )/i.test(trimmed) && trimmed.length < 100) {
      return line;
    }
    const firstSentence = trimmed.split(/[.!?]/)[0];
    return `${firstSentence}. Period. ${trimmed.slice(firstSentence.length).trim()}`;
  },
  story: (line) => {
    const trimmed = line.trim();
    const firstSentence = trimmed.split(/[.!?]/)[0];
    return `Last week, ${firstSentence.charAt(0).toLowerCase() + firstSentence.slice(1).replace(/^i /, "I ")}. ${trimmed.slice(firstSentence.length).trim()}`;
  },
  statistic: (line) => {
    // If content already has a number, lead with it
    const numMatch = line.match(/(\d+[\d,.]*%?)/);
    if (numMatch) {
      return `${numMatch[1]} — that's the number that matters here. ${line}`;
    }
    // Otherwise, add a plausible framing
    const firstSentence = line.split(/[.!?]/)[0];
    return `Here's a number worth thinking about. ${firstSentence}. ${line.slice(firstSentence.length).trim()}`;
  },
  contrarian: (line) => {
    const firstSentence = line.split(/[.!?]/)[0];
    return `Most people would disagree, but ${firstSentence.charAt(0).toLowerCase() + firstSentence.slice(1)}. ${line.slice(firstSentence.length).trim()}`;
  },
  curiosity: (line) => {
    const firstSentence = line.split(/[.!?]/)[0];
    return `Here's something most miss — ${firstSentence.charAt(0).toLowerCase() + firstSentence.slice(1)}. ${line.slice(firstSentence.length).trim()}`;
  },
};

function applyHookLine(content: string, hookType: HookType): string {
  const lines = content.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length === 0) return content;

  const template = HOOK_TEMPLATES[hookType];
  lines[0] = template(lines[0].trim());
  return lines.join("\n");
}

// ═══════════════════════════════════════════════════
// EMOJI TEXTURE
// ═══════════════════════════════════════════════════

function addEmojiTexture(
  content: string,
  platform: string,
  seed: number,
  config: HumanizationConfig,
): string {
  const frequency = config.emojiFrequency[platform] ?? 0;
  if (frequency === 0) return content;

  const rng = seededRandomForKey(seed, "emoji");
  if (rng > frequency) return content; // No emoji this time

  const platformEmojis = PLATFORM_EMOJIS[platform] ?? PLATFORM_EMOJIS.x;
  const emojiIndex = Math.floor(seededRandomForKey(seed, "emojiChoice") * platformEmojis.length);
  const emoji = platformEmojis[emojiIndex];

  // Place emoji at end of a random sentence (not the last one)
  const sentences = content.match(/[^.!?]+[.!?]+/g) ?? [content];
  if (sentences.length <= 1) return content;

  const insertIndex = Math.floor(seededRandomForKey(seed, "emojiPos") * (sentences.length - 1));
  sentences[insertIndex] = sentences[insertIndex].trimEnd() + ` ${emoji}`;

  return sentences.join(" ");
}

// ═══════════════════════════════════════════════════
// SENTENCE LENGTH VARIANCE
// ═══════════════════════════════════════════════════

function applySentenceVariance(content: string, seed: number): string {
  const sentences = content.match(/[^.!?]+[.!?]+/g);
  if (!sentences || sentences.length < 3) return content;

  const lengths = sentences.map((s) => s.trim().split(/\s+/).length);
  const avgLen = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((sum, l) => sum + (l - avgLen) ** 2, 0) / lengths.length;

  // If sentences are already varied, skip
  if (variance > 20) return content;

  const result: string[] = [];
  let i = 0;
  while (i < sentences.length) {
    const comboChance = seededRandomForKey(seed, `var_${i}`);
    // If two consecutive short sentences, combine them
    if (
      i + 1 < sentences.length &&
      lengths[i] < 8 &&
      lengths[i + 1] < 8 &&
      comboChance < 0.3
    ) {
      const combined = sentences[i].trim().replace(/[.!?]+$/, ",") + " " + sentences[i + 1].trim();
      result.push(combined);
      i += 2;
    }
    // If a very long sentence, try to split it
    else if (lengths[i] > 25 && comboChance < 0.25) {
      const words = sentences[i].trim().split(/\s+/);
      const mid = Math.floor(words.length / 2);
      // Find nearest natural split point (comma, "and", "but")
      let splitPoint = mid;
      for (let j = mid - 3; j <= mid + 3; j++) {
        if (j > 0 && j < words.length && /^(and|but|or|so|yet),?$/i.test(words[j])) {
          splitPoint = j;
          break;
        }
      }
      const first = words.slice(0, splitPoint + 1).join(" ");
      const second = words.slice(splitPoint + 1).join(" ");
      result.push(first.endsWith(".") || first.endsWith("!") || first.endsWith("?") ? first : first + ".");
      result.push(second.charAt(0).toUpperCase() + second.slice(1));
      i++;
    } else {
      result.push(sentences[i].trim());
      i++;
    }
  }

  return result.join(" ");
}

// ═══════════════════════════════════════════════════
// CONVERSATIONAL FILLERS
// ═══════════════════════════════════════════════════

const CONVERSATIONAL_FILLERS = [
  "honestly",
  "truth is",
  "turns out",
  "here's the thing",
  "funnily enough",
  "fun fact",
  "spoiler",
  "real talk",
];

function applyConversationalFiller(content: string, seed: number, config: HumanizationConfig): string {
  if (!config.conversationalFillers) return content;

  const rng = seededRandomForKey(seed, "filler");
  if (rng > 0.10) return content; // 10% chance

  const fillerIndex = Math.floor(seededRandomForKey(seed, "fillerChoice") * CONVERSATIONAL_FILLERS.length);
  const filler = CONVERSATIONAL_FILLERS[fillerIndex];

  // Insert at the start of the second sentence
  const sentences = content.match(/[^.!?]+[.!?]+/g);
  if (!sentences || sentences.length < 2) return content;

  sentences[1] = `${filler}, ${sentences[1].trim().charAt(0).toLowerCase() + sentences[1].trim().slice(1)}`;
  return sentences.join(" ");
}

// ═══════════════════════════════════════════════════
// PARAGRAPH BREAKING
// ═══════════════════════════════════════════════════

function applyParagraphBreaking(content: string, platform: string): string {
  // Only apply to LinkedIn and email
  if (platform !== "linkedin" && platform !== "email" && platform !== "blog") return content;

  const sentences = content.match(/[^.!?]+[.!?]+/g);
  if (!sentences || sentences.length < 4) return content;

  const paragraphs: string[] = [];
  let currentParagraph: string[] = [];
  let sentenceCount = 0;

  for (const sentence of sentences) {
    currentParagraph.push(sentence.trim());
    sentenceCount++;

    // Break every 1-3 sentences for readability
    if (sentenceCount >= 2 || (sentenceCount >= 1 && currentParagraph.join(" ").length > 150)) {
      paragraphs.push(currentParagraph.join(" "));
      currentParagraph = [];
      sentenceCount = 0;
    }
  }

  if (currentParagraph.length > 0) {
    paragraphs.push(currentParagraph.join(" "));
  }

  return paragraphs.join("\n\n");
}

// ═══════════════════════════════════════════════════
// PUNCTUATION VARIANCE
// ═══════════════════════════════════════════════════

function applyPunctuationVariance(content: string, seed: number, config: HumanizationConfig): string {
  if (!config.punctuationVariance) return content;

  let result = content;

  // Em-dash for commas (15% chance for eligible commas)
  const commas = result.match(/,/g) ?? [];
  if (commas.length > 2) {
    // Replace every 3rd comma with an em-dash pair
    let commaCount = 0;
    result = result.replace(/,/g, (match) => {
      commaCount++;
      if (commaCount % 3 === 0) {
        return " —";
      }
      return match;
    });
  }

  // Ellipsis for pauses (10% chance)
  const rng = seededRandomForKey(seed, "ellipsis");
  if (rng < 0.10) {
    // Replace a period mid-content with ellipsis
    const sentences = result.split(/\.(?=\s+[A-Z])/);
    if (sentences.length > 3) {
      const insertAt = Math.floor(seededRandomForKey(seed, "ellipsisPos") * (sentences.length - 2)) + 1;
      sentences[insertAt] = sentences[insertAt].trimEnd() + "...";
      result = sentences.join(". ");
    }
  }

  return result;
}

// ═══════════════════════════════════════════════════
// MAIN HUMANIZATION PIPELINE
// ═══════════════════════════════════════════════════

/**
 * Apply all humanization transformations to content.
 * Pure function — takes state, content, platform, and returns modified content.
 *
 * Transformations applied in order:
 * 1. Hook line variation (based on selected hook type)
 * 2. Emoji texture (platform-specific)
 * 3. Sentence length variance
 * 4. Conversational fillers
 * 5. Paragraph breaking (LinkedIn/email/blog)
 * 6. Punctuation variance
 */
export function addHumanTexture(
  content: string,
  platform: string,
  state: HumanizationState | null,
  config: HumanizationConfig = DEFAULT_HUMANIZATION_CONFIG,
): string {
  if (!content.trim()) return content;

  const timestamp = state?.lastPostTime ?? Date.now();
  const workspaceId = state?.workspaceId ?? "default";
  const seed = generateSeed(workspaceId, timestamp);

  // 1. Hook line variation
  if (config.hookRotation) {
    const hookType = selectHookType(state);
    content = applyHookLine(content, hookType);
  }

  // 2. Emoji texture
  content = addEmojiTexture(content, platform, seed, config);

  // 3. Sentence length variance
  if (config.sentenceVariance) {
    content = applySentenceVariance(content, seed);
  }

  // 4. Conversational fillers
  content = applyConversationalFiller(content, seed, config);

  // 5. Paragraph breaking
  content = applyParagraphBreaking(content, platform);

  // 6. Punctuation variance
  content = applyPunctuationVariance(content, seed, config);

  return content;
}

// ═══════════════════════════════════════════════════
// TIMEZONE OFFSET MAPPING
// ═══════════════════════════════════════════════════

/**
 * Simple UTC offset mapping for common IANA timezones.
 * Returns the offset in hours from UTC (e.g., +5.5 for IST, -5 for EST).
 * This avoids needing a heavy timezone library for the common case of
 * converting peak hours to local time.
 */
const TIMEZONE_OFFSETS: Record<string, number> = {
  "UTC": 0,
  "Etc/UTC": 0,
  "America/New_York": -5,
  "America/Chicago": -6,
  "America/Denver": -7,
  "America/Los_Angeles": -8,
  "America/Phoenix": -7,
  "America/Anchorage": -9,
  "Pacific/Honolulu": -10,
  "Europe/London": 0,
  "Europe/Paris": 1,
  "Europe/Berlin": 1,
  "Europe/Moscow": 3,
  "Asia/Kolkata": 5.5,
  "Asia/Calcutta": 5.5,
  "Asia/Dubai": 4,
  "Asia/Singapore": 8,
  "Asia/Shanghai": 8,
  "Asia/Tokyo": 9,
  "Asia/Seoul": 9,
  "Australia/Sydney": 11,
  "Australia/Melbourne": 11,
  "Pacific/Auckland": 13,
};

function getTimezoneOffset(timezone: string): number {
  // Direct lookup
  if (TIMEZONE_OFFSETS[timezone] !== undefined) {
    return TIMEZONE_OFFSETS[timezone];
  }
  // Try parsing fixed-offset formats like "UTC+5:30" or "GMT-7"
  const fixedMatch = timezone.match(/(?:UTC|GMT)([+-])(\d{1,2})(?::(\d{2}))?/);
  if (fixedMatch) {
    const sign = fixedMatch[1] === "+" ? 1 : -1;
    const hours = parseInt(fixedMatch[2], 10);
    const minutes = fixedMatch[3] ? parseInt(fixedMatch[3], 10) / 60 : 0;
    return sign * (hours + minutes);
  }
  // Default: assume UTC
  return 0;
}

// ═══════════════════════════════════════════════════
// OPTIMAL POST TIME CALCULATION
// ═══════════════════════════════════════════════════

interface PostTimeSlot {
  startHour: number; // UTC hour
  endHour: number;   // UTC hour
}

const PLATFORM_PEAK_TIMES: Record<string, PostTimeSlot[]> = {
  x: [
    { startHour: 8, endHour: 10 },
    { startHour: 12, endHour: 13 },
    { startHour: 17, endHour: 18 },
  ],
  linkedin: [
    { startHour: 7, endHour: 8 },
    { startHour: 12, endHour: 12 },
    { startHour: 17, endHour: 18 },
  ],
  instagram: [
    { startHour: 11, endHour: 13 },
    { startHour: 19, endHour: 21 },
  ],
  email: [
    { startHour: 9, endHour: 10 },
    { startHour: 14, endHour: 15 },
  ],
};

/**
 * Calculate the optimal post time for a platform.
 * Returns a unix timestamp (ms) within a peak window.
 * Adds ±30min jitter and avoids posting at the same time every day.
 */
export function calculateOptimalPostTime(
  platform: string,
  state: HumanizationState | null,
  timezone: string,
): number {
  const slots = PLATFORM_PEAK_TIMES[platform] ?? PLATFORM_PEAK_TIMES.x;
  const offsetHours = getTimezoneOffset(timezone);
  const now = Date.now();

  // Pick a slot based on variation (don't always pick first)
  const seed = state
    ? generateSeed(state.workspaceId, state.postsToday)
    : generateSeed("default", Math.floor(now / 86400000));
  const rng = seededRandomForKey(seed, "timeslot");
  const slotIndex = Math.floor(rng * slots.length);
  const slot = slots[slotIndex];

  // Peak times are defined in LOCAL hours. Convert to UTC by subtracting
  // the timezone offset, then normalize to [0, 24).
  const localTargetHour = slot.startHour + Math.floor(seededRandomForKey(seed, "hourOffset") * (slot.endHour - slot.startHour + 1));
  let utcTargetHour = localTargetHour - offsetHours;
  // Normalize to 0-24 range
  utcTargetHour = ((utcTargetHour % 24) + 24) % 24;

  // Calculate today's date at the target UTC hour
  const today = new Date(now);
  today.setUTCHours(Math.floor(utcTargetHour), 0, 0, 0);

  // Add jitter: ±30 minutes
  const jitterMinutes = Math.floor(seededRandomForKey(seed, "jitter") * 61) - 30;
  const jitterMs = jitterMinutes * 60 * 1000;
  const scheduledTime = today.getTime() + jitterMs;

  // If the time has already passed today, schedule for tomorrow
  if (scheduledTime <= now) {
    return scheduledTime + 86400000;
  }

  return scheduledTime;
}

// ═══════════════════════════════════════════════════
// ACTIVE HOURS MIMICRY DETECTION
// ═══════════════════════════════════════════════════

/**
 * Detect if the workspace has organic posting patterns.
 * Returns true if posts are at varied times (3+ distinct hours),
 * false if all posts are at :00 or :30 marks (bot-like pattern).
 */
export function shouldMimicActiveHours(state: HumanizationState | null): boolean {
  if (!state || !state.lastPostTime) return false;

  // If we don't have enough data, default to false
  if (state.postsToday < 3) return false;

  // We check the lastPostTime's minute offset as a proxy.
  // Organic posts tend to have non-round minute values.
  // :00 and :30 marks suggest scheduled/bot behavior.
  const lastMinute = new Date(state.lastPostTime).getMinutes();
  const isRoundTime = lastMinute === 0 || lastMinute === 30;

  // If the only post time we have is at a :00 or :30 mark, suspect bot behavior
  // Return true to add more humanization (jitter, varied timing)
  return isRoundTime;
}

// ═══════════════════════════════════════════════════
// REPLY DEPTH VARIATION
// ═══════════════════════════════════════════════════

type ReplyDepth = "short" | "medium" | "long";

/**
 * Vary reply/thread formatting for more natural engagement patterns.
 * For reply threads (Twitter/LinkedIn):
 *   - Vary reply length: short (1-2 sentences), medium (3-4), long (thread-style)
 *   - Add conversational openers occasionally
 *   - For threads: vary tweet count (2-7, not always 5)
 */
export function generateReplyDepthVariation(
  content: string,
  platform: string,
  seed?: number,
): string {
  const usedSeed = seed ?? Date.now();
  const depthRoll = seededRandom(usedSeed);

  let depth: ReplyDepth;
  if (depthRoll < 0.45) depth = "short";
  else if (depthRoll < 0.80) depth = "medium";
  else depth = "long";

  // For platforms that don't support threads, keep it as-is
  if (platform !== "x" && platform !== "linkedin") {
    return content;
  }

  const sentences = content.match(/[^.!?]+[.!?]+/g) ?? [content];

  switch (depth) {
    case "short": {
      // 1-2 sentences max
      const shortContent = sentences.slice(0, 2).join(" ").trim();
      // Occasionally add a conversational prefix
      const prefixRoll = seededRandomForKey(usedSeed, "prefix_short");
      if (prefixRoll < 0.15) {
        const prefixes = ["^^", "Adding to this:", "This.", "+1 on this.", "Worth emphasizing:"];
        const prefix = prefixes[Math.floor(seededRandomForKey(usedSeed, "prefixChoice") * prefixes.length)];
        return `${prefix}\n\n${shortContent}`;
      }
      return shortContent;
    }

    case "medium": {
      // 3-4 sentences
      return sentences.slice(0, 4).join(" ").trim();
    }

    case "long": {
      // Thread-style: break into chunks of 2-3 sentences, vary count
      const chunkCount = Math.floor(seededRandomForKey(usedSeed, "threadCount") * 6) + 2; // 2-7 chunks
      const chunkSize = Math.max(2, Math.ceil(sentences.length / chunkCount));

      const chunks: string[] = [];
      for (let i = 0; i < sentences.length && chunks.length < chunkCount; i += chunkSize) {
        const chunk = sentences.slice(i, i + chunkSize).join(" ").trim();
        if (chunk) chunks.push(chunk);
      }

      return chunks.join("\n\n---\n\n");
    }
  }
}