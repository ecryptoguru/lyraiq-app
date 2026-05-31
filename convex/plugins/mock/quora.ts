// ═══ MOCK QUORA ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention } from "../types";
import type { Id } from "../../_generated/dataModel";

export class QuoraMockPlugin extends BaseMockPlugin {
  name = "Quora";
  platform = "quora" as const;

  constraints: PlatformConstraints = {
    maxLength: 50000,
    mediaLimit: 5,
    hashtagLimit: 0, // Quora uses topics, not hashtags
    supportedMediaTypes: ["image"],
    allowsLinks: true,
    allowsMentions: true, // Uses @mentions
  };

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["comment", "mention"] as const;
    const count = Math.floor(Math.random() * 4);
    return Array.from({ length: count }, (_, i) => ({
      id: `qr_mention_${Date.now()}_${i}`,
      platform: "quora" as const,
      author: `Quora User ${i + 1}`,
      content: `Great answer. ${["This clarified things.", "Adding to this perspective...", "Follow up question:"][i % 3]}`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://quora.com/answer/mock_${Date.now()}_${i}`,
    }));
  }
}

export const quoraPlugin = new QuoraMockPlugin();