// ═══ MOCK MEDIUM ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention } from "../types";
import type { Id } from "../../_generated/dataModel";

export class MediumMockPlugin extends BaseMockPlugin {
  name = "Medium";
  platform = "medium" as const;

  constraints: PlatformConstraints = {
    maxLength: 100000,
    mediaLimit: 20,
    hashtagLimit: 5, // Medium uses tags
    supportedMediaTypes: ["image", "video"],
    allowsLinks: true,
    allowsMentions: false, // Medium doesn't have @mentions in stories
  };

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["comment", "reaction"] as const;
    const count = Math.floor(Math.random() * 4);
    return Array.from({ length: count }, (_, i) => ({
      id: `md_mention_${Date.now()}_${i}`,
      platform: "medium" as const,
      author: `Medium Reader ${i + 1}`,
      content: `Well written piece. ${["👏", "Insightful", "Bookmarked"][i % 3]}`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://medium.com/@user/mock_${Date.now()}_${i}`,
    }));
  }
}

export const mediumPlugin = new MediumMockPlugin();