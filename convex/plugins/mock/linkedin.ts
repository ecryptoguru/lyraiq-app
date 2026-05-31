// ═══ MOCK LINKEDIN ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention } from "../types";
import type { Id } from "../../_generated/dataModel";

export class LinkedInMockPlugin extends BaseMockPlugin {
  name = "LinkedIn";
  platform = "linkedin" as const;

  constraints: PlatformConstraints = {
    maxLength: 3000,
    mediaLimit: 9,
    hashtagLimit: 5,
    supportedMediaTypes: ["image", "video", "carousel"],
    allowsLinks: true,
    allowsMentions: true,
  };

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["comment", "reaction", "mention"] as const;
    const count = Math.floor(Math.random() * 5);
    return Array.from({ length: count }, (_, i) => ({
      id: `li_mention_${Date.now()}_${i}`,
      platform: "linkedin" as const,
      author: `LinkedIn User ${i + 1}`,
      content: `Great insight on ${["marketing", "growth", "AI", "strategy"][i % 4]}!`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://linkedin.com/post/mock_${Date.now()}_${i}`,
    }));
  }
}

export const linkedinPlugin = new LinkedInMockPlugin();