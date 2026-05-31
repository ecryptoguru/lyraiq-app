import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Daily budget reset at midnight UTC
crons.daily(
  "resetDailyBudget",
  { hourUTC: 0, minuteUTC: 0 },
  internal.cronsHandlers.resetDailyBudget,
  {}
);

// Ebbinghaus decay on episodic memory — daily at 3 AM UTC
crons.daily(
  "decayEpisodicMemory",
  { hourUTC: 3, minuteUTC: 0 },
  internal.cronsHandlers.decayEpisodicMemory,
  {}
);

// Reset humanization state daily at midnight UTC (alongside budget reset)
crons.daily(
  "resetHumanizationState",
  { hourUTC: 0, minuteUTC: 0 },
  internal.cronsHandlers.resetHumanizationState,
  {}
);

// M6: Process PENDING compliance checks — every 5 minutes
crons.interval(
  "processPendingComplianceChecks",
  { minutes: 5 },
  internal.cronsHandlers.processPendingComplianceChecks,
  {}
);

// Google Calendar sync — every 15 minutes
crons.interval(
  "syncGoogleCalendar",
  { minutes: 15 },
  internal.cronsHandlers.syncGoogleCalendar,
  {}
);

// Cleanup expired OAuth states — daily at 1 AM UTC
// Prevents stale calendarOAuthStates from accumulating indefinitely
crons.daily(
  "cleanupExpiredOAuthStates",
  { hourUTC: 1, minuteUTC: 0 },
  internal.cronsHandlers.cleanupExpiredOAuthStates,
  {}
);

export default crons;