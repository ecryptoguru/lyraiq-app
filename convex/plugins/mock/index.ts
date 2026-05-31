// ═══ MOCK PLUGINS — Barrel Export ═══
// Re-exports all mock platform adapters for convenient importing.

export { linkedinPlugin, LinkedInMockPlugin } from "./linkedin";
export { xTwitterPlugin, XTwitterMockPlugin } from "./x";
export { instagramPlugin, InstagramMockPlugin } from "./instagram";
export { youtubePlugin, YouTubeMockPlugin } from "./youtube";
export { substackPlugin, SubstackMockPlugin } from "./substack";
export { mediumPlugin, MediumMockPlugin } from "./medium";
export { tiktokPlugin, TikTokMockPlugin } from "./tiktok";
export { redditPlugin, RedditMockPlugin } from "./reddit";
export { quoraPlugin, QuoraMockPlugin } from "./quora";
export { productHuntPlugin, ProductHuntMockPlugin } from "./productHunt";

import { linkedinPlugin } from "./linkedin";
import { xTwitterPlugin } from "./x";
import { instagramPlugin } from "./instagram";
import { youtubePlugin } from "./youtube";
import { substackPlugin } from "./substack";
import { mediumPlugin } from "./medium";
import { tiktokPlugin } from "./tiktok";
import { redditPlugin } from "./reddit";
import { quoraPlugin } from "./quora";
import { productHuntPlugin } from "./productHunt";
import type { PlatformPlugin, Platform } from "../types";

/** Map of all mock plugins keyed by platform identifier */
export const MOCK_PLUGINS: Record<Exclude<Platform, "telegram">, PlatformPlugin> = {
  linkedin: linkedinPlugin,
  x: xTwitterPlugin,
  instagram: instagramPlugin,
  youtube: youtubePlugin,
  substack: substackPlugin,
  medium: mediumPlugin,
  tiktok: tiktokPlugin,
  reddit: redditPlugin,
  quora: quoraPlugin,
  producthunt: productHuntPlugin,
};