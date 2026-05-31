// ═══ MOCK PRODUCTHUNT ADAPTER ═══

import { BaseMockPlugin } from "./base";
import type { PlatformConstraints, Mention } from "../types";
import type { Id } from "../../_generated/dataModel";

export class ProductHuntMockPlugin extends BaseMockPlugin {
  name = "Product Hunt";
  platform = "producthunt" as const;

  constraints: PlatformConstraints = {
    maxLength: 5000,
    mediaLimit: 5,
    hashtagLimit: 0, // Product Hunt uses topics/tags
    supportedMediaTypes: ["image", "video"],
    allowsLinks: true,
    allowsMentions: true,
  };

  protected generateMockMentions(
    workspaceId: Id<"workspaces">,
    since: number,
  ): Mention[] {
    const types = ["comment", "reaction"] as const;
    const count = Math.floor(Math.random() * 6);
    return Array.from({ length: count }, (_, i) => ({
      id: `ph_mention_${Date.now()}_${i}`,
      platform: "producthunt" as const,
      author: `Hunter ${i + 1}`,
      content: `${["Congrats on the launch! 🚀", "Interesting product.", "Upvoted!"][i % 3]}`,
      timestamp: since + Math.floor(Math.random() * (Date.now() - since)),
      type: types[i % types.length],
      postUrl: `https://producthunt.com/posts/mock_${Date.now()}_${i}`,
    }));
  }
}

export const productHuntPlugin = new ProductHuntMockPlugin();