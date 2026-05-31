// ═══ MOCK TIKTOK ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention, Media } from "../types";
import type { Id } from "../../_generated/dataModel";

export class TikTokMockPlugin extends BaseMockPlugin {
  name = "TikTok";
  platform = "tiktok" as const;

  constraints: PlatformConstraints = {
    maxLength: 2200,
    mediaLimit: 1, // Single video per post
    hashtagLimit: 10,
    supportedMediaTypes: ["video"],
    allowsLinks: false, // TikTok doesn't support clickable links in captions
    allowsMentions: true,
  };

  protected validateContent(content: string, media: Media[]): string | null {
    // TikTok requires video media
    if (media.length === 0) {
      return "TikTok posts require a video attachment";
    }
    if (!media.every((m) => m.type === "video")) {
      return "TikTok only supports video media";
    }
    return super.validateContent(content, media);
  }

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["comment", "mention", "reaction"] as const;
    const count = Math.floor(Math.random() * 12);
    return Array.from({ length: count }, (_, i) => ({
      id: `tt_mention_${Date.now()}_${i}`,
      platform: "tiktok" as const,
      author: `@tiktok_user_${i + 1}`,
      content: `This is everything! ${["🔥🔥🔥", "POV:", "tutorial please"][i % 3]}`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://tiktok.com/@user/video/mock_${Date.now()}_${i}`,
    }));
  }
}

export const tiktokPlugin = new TikTokMockPlugin();