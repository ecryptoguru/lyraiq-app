// ═══ MOCK X/TWITTER ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention } from "../types";
import type { Id } from "../../_generated/dataModel";

export class XTwitterMockPlugin extends BaseMockPlugin {
  name = "X (Twitter)";
  platform = "x" as const;

  constraints: PlatformConstraints = {
    maxLength: 280,
    mediaLimit: 4,
    hashtagLimit: 3,
    supportedMediaTypes: ["image", "video", "gif"],
    allowsLinks: true,
    allowsMentions: true,
  };

  protected simulateRateLimit(): boolean {
    // X has aggressive rate limits — 5% simulation
    return Math.random() < 0.05;
  }

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["mention", "reply", "reaction"] as const;
    const count = Math.floor(Math.random() * 8);
    return Array.from({ length: count }, (_, i) => ({
      id: `x_mention_${Date.now()}_${i}`,
      platform: "x" as const,
      author: `@twitter_user_${i + 1}`,
      content: `@yourbrand have you seen this? ${["🔥", "💯", "🧵"][i % 3]}`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://x.com/user/status/mock_${Date.now()}_${i}`,
    }));
  }
}

export const xTwitterPlugin = new XTwitterMockPlugin();