// ═══ MOCK REDDIT ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention } from "../types";
import type { Id } from "../../_generated/dataModel";

export class RedditMockPlugin extends BaseMockPlugin {
  name = "Reddit";
  platform = "reddit" as const;

  constraints: PlatformConstraints = {
    maxLength: 40000,
    mediaLimit: 20,
    hashtagLimit: 0, // Reddit doesn't use hashtags
    supportedMediaTypes: ["image", "video", "gif"],
    allowsLinks: true,
    allowsMentions: true, // Uses u/username mentions
  };

  protected simulateError(): string | null {
    // Reddit can be strict — 4% random error simulation
    if (Math.random() < 0.04) return "Subreddit requires account age/karma threshold";
    return null;
  }

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["comment", "mention", "reaction"] as const;
    const count = Math.floor(Math.random() * 7);
    return Array.from({ length: count }, (_, i) => ({
      id: `rd_mention_${Date.now()}_${i}`,
      platform: "reddit" as const,
      author: `u/redditor_${i + 1}`,
      content: `Thanks for sharing this. ${["Upvoted.", "Saved for later.", "Cross-posted to r/marketing."][i % 3]}`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://reddit.com/r/subreddit/comments/mock_${Date.now()}_${i}`,
    }));
  }
}

export const redditPlugin = new RedditMockPlugin();