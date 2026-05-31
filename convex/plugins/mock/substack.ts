// ═══ MOCK SUBSTACK ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention } from "../types";
import type { Id } from "../../_generated/dataModel";

export class SubstackMockPlugin extends BaseMockPlugin {
  name = "Substack";
  platform = "substack" as const;

  constraints: PlatformConstraints = {
    maxLength: 100000,
    mediaLimit: 20,
    hashtagLimit: 0, // Substack uses tags, not hashtags
    supportedMediaTypes: ["image", "video"],
    allowsLinks: true,
    allowsMentions: true,
  };

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["comment", "mention"] as const;
    const count = Math.floor(Math.random() * 6);
    return Array.from({ length: count }, (_, i) => ({
      id: `ss_mention_${Date.now()}_${i}`,
      platform: "substack" as const,
      author: `Substack Reader ${i + 1}`,
      content: `Excellent article. ${["Shared with my network.", "Thoughtful analysis.", "Looking forward to more."][i % 3]}`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://substack.com/post/mock_${Date.now()}_${i}`,
    }));
  }
}

export const substackPlugin = new SubstackMockPlugin();