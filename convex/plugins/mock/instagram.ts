// ═══ MOCK INSTAGRAM ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention, Media } from "../types";
import type { Id } from "../../_generated/dataModel";

export class InstagramMockPlugin extends BaseMockPlugin {
  name = "Instagram";
  platform = "instagram" as const;

  constraints: PlatformConstraints = {
    maxLength: 2200,
    mediaLimit: 10,
    hashtagLimit: 30,
    supportedMediaTypes: ["image", "video", "carousel"],
    allowsLinks: false, // Instagram doesn't allow clickable links in captions
    allowsMentions: true,
  };

  protected validateContent(content: string, media: Media[]): string | null {
    // Instagram requires at least one media attachment for posts
    if (media.length === 0) {
      return "Instagram posts require at least one media attachment";
    }
    return super.validateContent(content, media);
  }

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["comment", "mention", "reaction"] as const;
    const count = Math.floor(Math.random() * 10);
    return Array.from({ length: count }, (_, i) => ({
      id: `ig_mention_${Date.now()}_${i}`,
      platform: "instagram" as const,
      author: `@instagram_user_${i + 1}`,
      content: `Love this content! ${["❤️", "🔥", "👏"][i % 3]}`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://instagram.com/p/mock_${Date.now()}_${i}`,
    }));
  }
}

export const instagramPlugin = new InstagramMockPlugin();