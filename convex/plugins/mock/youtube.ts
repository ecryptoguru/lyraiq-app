// ═══ MOCK YOUTUBE ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention, Media } from "../types";
import type { Id } from "../../_generated/dataModel";

export class YouTubeMockPlugin extends BaseMockPlugin {
  name = "YouTube";
  platform = "youtube" as const;

  constraints: PlatformConstraints = {
    maxLength: 5000,
    mediaLimit: 1, // One video per upload
    hashtagLimit: 0, // Hashtags go in tags, not description
    supportedMediaTypes: ["video"],
    allowsLinks: true,
    allowsMentions: false,
  };

  protected validateContent(content: string, media: Media[]): string | null {
    // YouTube requires video media
    if (media.length === 0) {
      return "YouTube uploads require a video attachment";
    }
    if (!media.every((m) => m.type === "video")) {
      return "YouTube only supports video media";
    }
    return super.validateContent(content, media);
  }

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["comment", "reply", "reaction"] as const;
    const count = Math.floor(Math.random() * 15);
    return Array.from({ length: count }, (_, i) => ({
      id: `yt_mention_${Date.now()}_${i}`,
      platform: "youtube" as const,
      author: `YouTube Viewer ${i + 1}`,
      content: `Great video! ${["Subscribed!", "Learned a lot", "More like this please"][i % 3]}`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://youtube.com/watch?v=mock_${Date.now()}`,
    }));
  }
}

export const youtubePlugin = new YouTubeMockPlugin();