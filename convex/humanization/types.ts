/**
 * ═══ HUMANIZATION ENGINE — Type Definitions ═══
 *
 * Types for the humanization system that makes AI-generated content
 * feel more organic and less robotic.
 */

export type TimeOfDay = "earlyMorning" | "morning" | "afternoon" | "evening" | "night";

export type HookType =
  | "question"
  | "bold_statement"
  | "story"
  | "statistic"
  | "contrarian"
  | "curiosity";

export const HOOK_TYPES: HookType[] = [
  "question",
  "bold_statement",
  "story",
  "statistic",
  "contrarian",
  "curiosity",
];

export interface HumanizationState {
  workspaceId: string;
  platform: string;
  postsToday: number;
  repliesToday: number;
  followsToday: number;
  lastPostTime?: number;
  lastHookType?: string;
  recentHashtags?: string[];
  lastResetAt: number;
}

export interface HumanizationConfig {
  emojiFrequency: Record<string, number>; // platform → probability
  hookRotation: boolean;
  sentenceVariance: boolean;
  conversationalFillers: boolean;
  paragraphBreaking: boolean;
  punctuationVariance: boolean;
}

export const DEFAULT_HUMANIZATION_CONFIG: HumanizationConfig = {
  emojiFrequency: {
    x: 0.10,
    linkedin: 0.05,
    instagram: 0.30,
    email: 0,
  },
  hookRotation: true,
  sentenceVariance: true,
  conversationalFillers: true,
  paragraphBreaking: true,
  punctuationVariance: true,
};

export const PLATFORM_EMOJIS: Record<string, string[]> = {
  x: ["🧵", "💡", "⚡", "🔥", "👀"],
  linkedin: ["📊", "💡", "🚀", "📈", "🎯"],
  instagram: ["✨", "💫", "🔥", "💪", "👀", "🧡", "🌿", "☕", "📈", "💎"],
};