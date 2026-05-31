// Humanization utilities: jitter, active hours, volume caps

export function applyJitter(scheduledAt: number): number {
  const jitterMinutes = Math.floor(Math.random() * 8); // 0–8 minutes
  return scheduledAt + jitterMinutes * 60000;
}

export function avoidExactMinutes(scheduledAt: number): number {
  const date = new Date(scheduledAt);
  const seconds = date.getSeconds();
  if (seconds === 0) {
    date.setSeconds(15 + Math.floor(Math.random() * 30)); // 15-44 seconds
  }
  return date.getTime();
}

export function enforceActiveHours(scheduledAt: number): number {
  const date = new Date(scheduledAt);
  const istHours = (date.getUTCHours() + 5.5) % 24;
  if (istHours < 8 || istHours >= 22) {
    // Push to 8:30 AM IST tomorrow = 3:00 AM UTC
    date.setUTCHours(3, 0, 0, 0);
    date.setDate(date.getDate() + 1);
  }
  return date.getTime();
}

export function enforceDailyCap(
  postsToday: number,
  repliesToday: number,
  maxPosts: number,
  maxReplies: number,
): { canPost: boolean; canReply: boolean } {
  return {
    canPost: postsToday < maxPosts,
    canReply: repliesToday < maxReplies,
  };
}

export const HOOK_TEMPLATES = [
  "curiosity",
  "specificity",
  "proof",
  "urgency",
  "contrarian",
  "mechanism",
  "identity",
  "question",
  "story",
  "data",
  "analogy",
  "challenge",
] as const;

export function getNextHookType(lastHookType?: string): string {
  const available = HOOK_TEMPLATES.filter((h) => h !== lastHookType);
  return available[Math.floor(Math.random() * available.length)];
}

export function getRandomEmojiCount(): number {
  // 0-3 per post, never predictable
  return Math.floor(Math.random() * 4);
}

export function getReplyDepth(): "short" | "medium" | "detailed" {
  const rand = Math.random();
  if (rand < 0.7) return "short";
  if (rand < 0.9) return "medium";
  return "detailed";
}