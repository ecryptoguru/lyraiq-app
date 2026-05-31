import { action, internalAction } from "../_generated/server";
import { v } from "convex/values";
import { internal } from "../_generated/api";

// ═══ CALENDAR INTEGRATION — Actions (HTTP calls) ═══
// Actions can make external HTTP requests (mutations/queries cannot)

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_CALENDAR_API = "https://www.googleapis.com/calendar/v3";

function getRedirectUri(): string {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!convexUrl) throw new Error("NEXT_PUBLIC_CONVEX_URL environment variable is required");
  const base = convexUrl.replace("wss://", "https://").replace("ws://", "http://");
  return `${base}/api/auth/callback/google-calendar`;
}

// ─── Client-facing actions ──────────────────────────────────

export const getGoogleAuthUrl = action({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) throw new Error("GOOGLE_CLIENT_ID not configured");

    // SECURITY FIX: Generate cryptographically random state nonce
    // to prevent OAuth CSRF attacks
    const state = await ctx.runMutation(internal.calendar.queries.createOAuthState, {
      workspaceId: args.workspaceId,
    });

    const redirectUri = getRedirectUri();
    const scope = "https://www.googleapis.com/auth/calendar.events";

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope,
      access_type: "offline",
      prompt: "consent",
      state,
    });

    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` };
  },
});

// SECURITY FIX: Convert to internalAction so it can only be called
// from trusted server code (HTTP callback or cron handlers)
export const exchangeAuthCode = internalAction({
  args: {
    state: v.string(),
    code: v.string(),
  },
  handler: async (ctx, args) => {
    // Validate the state nonce before processing
    const stateRecord = await ctx.runQuery(internal.calendar.queries.validateOAuthState, {
      state: args.state,
    });
    if (!stateRecord) {
      throw new Error("Invalid or expired OAuth state parameter — possible CSRF attack");
    }

    const workspaceId = stateRecord.workspaceId;

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new Error("Google OAuth not configured");

    const redirectUri = getRedirectUri();

    const response = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code: args.code,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });

    if (!response.ok) {
      const error = await response.text();
      // SECURITY FIX: Sanitize error before logging — redact tokens and escape HTML
      const safeError = error
        .replace(/[a-zA-Z0-9_-]{20,}/g, "[REDACTED]")
        .replace(/[<>]/g, "_")
        .slice(0, 200);
      console.error("[exchangeAuthCode] Token exchange failed:", safeError);
      throw new Error("Failed to exchange authorization code");
    }

    const data = await response.json() as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };

    await ctx.runMutation(internal.calendar.queries.connectCalendarFromOAuth, {
      workspaceId,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + data.expires_in * 1000,
      calendarId: "primary",
    });

    // Clean up the state nonce after successful use
    await ctx.runMutation(internal.calendar.queries.deleteOAuthState, {
      state: args.state,
    });

    return { success: true };
  },
});

export const syncCalendarNow = action({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    return await ctx.runAction(internal.calendar.actions.syncToGoogleCalendar, {
      workspaceId: args.workspaceId,
    });
  },
});

// ─── Internal action for cron + programmatic sync ────────────

export const refreshCalendarToken = internalAction({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const integration = await ctx.runQuery(
      internal.calendar.queries.getIntegrationForSync,
      { workspaceId: args.workspaceId },
    );

    if (!integration) throw new Error("No calendar integration found");
    if (integration.status === "disconnected") throw new Error("Calendar disconnected");

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw new Error("Google OAuth not configured");

    const response = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: integration.refreshToken,
        grant_type: "refresh_token",
      }).toString(),
    });

    if (!response.ok) {
      await ctx.runMutation(internal.calendar.queries.markIntegrationExpired, {
        workspaceId: args.workspaceId,
      });
      throw new Error("Failed to refresh token — integration marked as expired");
    }

    const data = await response.json() as { access_token: string; expires_in: number };

    await ctx.runMutation(internal.calendar.queries.updateCalendarTokens, {
      workspaceId: args.workspaceId,
      accessToken: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    });

    return data.access_token;
  },
});

export const syncToGoogleCalendar = internalAction({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const integration = await ctx.runQuery(
      internal.calendar.queries.getIntegrationForSync,
      { workspaceId: args.workspaceId },
    );

    if (!integration || integration.status === "disconnected" || !integration.syncEnabled) {
      return { created: 0, deleted: 0, errors: [] as string[], skipped: true };
    }

    // Refresh token if expired
    let accessToken: string;
    if (integration.expiresAt <= Date.now()) {
      accessToken = await ctx.runAction(internal.calendar.actions.refreshCalendarToken, {
        workspaceId: args.workspaceId,
      });
    } else {
      accessToken = integration.accessToken;
    }

    const calendarId = integration.calendarId ?? "primary";

    // HIGH FIX: Add batching/limit to prevent timeout with large numbers of posts
    const BATCH_SIZE = 50;

    // Fetch scheduled posts without Google Calendar events
    const scheduledPosts = await ctx.runQuery(
      internal.calendar.queries.getUnsyncedScheduledPosts,
      { workspaceId: args.workspaceId, limit: BATCH_SIZE },
    );

    // Fetch cancelled/failed posts with Google events to delete
    const cancelledPosts = await ctx.runQuery(
      internal.calendar.queries.getCancelledPostsWithEvents,
      { workspaceId: args.workspaceId, limit: BATCH_SIZE },
    );

    let created = 0;
    let deleted = 0;
    const errors: string[] = [];

    // Create Google Calendar events for unsynced posts
    for (const post of scheduledPosts) {
      try {
        const draft = await ctx.runQuery(
          internal.calendar.queries.getDraftForPost,
          { draftId: post.draftId },
        );

        const content = draft?.content ?? "";
        const podName = draft?.podName ?? "";
        const summary = `[${post.platform}] Post: ${content.slice(0, 50)}`;
        const description = `${content}\n\nPod: ${podName}\nPlatform: ${post.platform}\nPostID: ${post._id}`;

        const startTime = new Date(post.scheduledAt).toISOString();
        const endTime = new Date(post.scheduledAt + 15 * 60 * 1000).toISOString();

        // ── Idempotency: Search for existing event by PostID in description ──
        const searchResponse = await fetch(
          `${GOOGLE_CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events?q=${encodeURIComponent(String(post._id))}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );

        if (searchResponse.ok) {
          const searchData = await searchResponse.json() as { items?: Array<{ id: string }> };
          const existingEvent = searchData.items?.[0];
          if (existingEvent) {
            await ctx.runMutation(internal.calendar.queries.updateScheduledPostGoogleEvent, {
              postId: post._id,
              googleCalendarEventId: existingEvent.id,
            });
            created++;
            continue;
          }
        }

        const eventResponse = await fetch(
          `${GOOGLE_CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              summary,
              description,
              start: { dateTime: startTime },
              end: { dateTime: endTime },
            }),
          },
        );

        if (eventResponse.status === 401) {
          await ctx.runMutation(internal.calendar.queries.markIntegrationExpired, {
            workspaceId: args.workspaceId,
          });
          throw new Error("Google Calendar API returned 401 — integration expired");
        }

        if (!eventResponse.ok) {
          const errText = await eventResponse.text();
          errors.push(`Create event for post ${post._id}: ${errText}`);
          continue;
        }

        const eventData = await eventResponse.json() as { id: string };

        await ctx.runMutation(internal.calendar.queries.updateScheduledPostGoogleEvent, {
          postId: post._id,
          googleCalendarEventId: eventData.id,
        });

        created++;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        errors.push(`Post ${post._id}: ${msg}`);
      }
    }

    // Delete Google Calendar events for cancelled/failed posts
    for (const post of cancelledPosts) {
      try {
        const deleteResponse = await fetch(
          `${GOOGLE_CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events/${post.googleCalendarEventId}`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        );

        if (deleteResponse.ok || deleteResponse.status === 404) {
          await ctx.runMutation(internal.calendar.queries.updateScheduledPostGoogleEvent, {
            postId: post._id,
            googleCalendarEventId: undefined,
          });
          deleted++;
        } else {
          const errText = await deleteResponse.text();
          errors.push(`Delete event for post ${post._id}: ${errText}`);
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        errors.push(`Post ${post._id} delete: ${msg}`);
      }
    }

    // Mark sync timestamp
    await ctx.runMutation(internal.calendar.queries.markCalendarSynced, {
      workspaceId: args.workspaceId,
    });

    return { created, deleted, errors };
  },
});