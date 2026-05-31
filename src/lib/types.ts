import type { Doc } from "../../convex/_generated/dataModel";

export type DraftDoc = Doc<"contentDrafts">;
export type ScheduledPostDoc = Doc<"scheduledPosts">;
export type CalendarIntegration = Doc<"calendarIntegrations">;

export type CalendarItem =
  | {
      id: string;
      type: "draft";
      platform: string;
      date: Date;
      timestamp: number;
      status: string;
      data: DraftDoc;
      draftData?: DraftDoc;
    }
  | {
      id: string;
      type: "scheduled";
      platform: string;
      date: Date;
      timestamp: number;
      status: string;
      data: ScheduledPostDoc;
      draftData?: DraftDoc;
    };
