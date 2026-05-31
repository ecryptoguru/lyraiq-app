import { query, mutation, internalQuery, internalMutation } from "../_generated/server";
import { v } from "convex/values";
import { authorizeWorkspace, authorizeWorkspaceAdmin } from "../lib/auth";
import { Id } from "../_generated/dataModel";
import { encrypt, decrypt } from "../lib/crypto";

// ─── OAuth State Management ─────────────────────────────────
// Stores temporary state nonces for Google Calendar OAuth CSRF protection

export const createOAuthState = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
  },
  handler: async (ctx, args) => {
    // Generate a random state nonce using Convex's deterministic ID
    const state = crypto.randomUUID();
    
    await ctx.db.insert("calendarOAuthStates", {
      state,
      workspaceId: args.workspaceId,
      createdAt: Date.now(),
    });

    return state;
  },
});

export const validateOAuthState = internalQuery({
  args: {
    state: v.string(),
  },
  handler: async (ctx, args) => {
    const stateRecord = await ctx.db
      .query("calendarOAuthStates")
      .withIndex("by_state", (q) => q.eq("state", args.state))
      .first();

    if (!stateRecord) return null;

    // Check if state is expired (15 minutes max)
    const isExpired = Date.now() - stateRecord.createdAt > 15 * 60 * 1000;
    if (isExpired) return null;

    return { workspaceId: stateRecord.workspaceId };
  },
});

export const deleteOAuthState = internalMutation({
  args: {
    state: v.string(),
  },
  handler: async (ctx, args) => {
    const stateRecord = await ctx.db
      .query("calendarOAuthStates")
      .withIndex("by_state", (q) => q.eq("state", args.state))
      .first();

    if (stateRecord) {
      await ctx.db.delete(stateRecord._id);
    }
  },
});

// ═══ CALENDAR INTEGRATION — Queries & Mutations ═══

// ─── Public (client-facing) ────────────────────────────────

export const getCalendarIntegration = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    const integration = await ctx.db
      .query("calendarIntegrations")
      .withIndex("by_workspace_provider", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("provider", "google_calendar")
      )
      .first();

    if (!integration) return null;

    // Don't expose tokens to the client
    return {
      _id: integration._id,
      workspaceId: integration.workspaceId,
      provider: integration.provider,
      calendarId: integration.calendarId,
      syncEnabled: integration.syncEnabled,
      lastSyncedAt: integration.lastSyncedAt,
      status: integration.status,
      connectedAt: integration.connectedAt,
    };
  },
});

export const connectCalendar = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    accessToken: v.string(),
    refreshToken: v.string(),
    expiresAt: v.number(),
    calendarId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceAdmin(ctx, args.workspaceId);

    const existing = await ctx.db
      .query("calendarIntegrations")
      .withIndex("by_workspace_provider", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("provider", "google_calendar")
      )
      .first();

    const encryptedAccessToken = await encrypt(args.accessToken);
    const encryptedRefreshToken = await encrypt(args.refreshToken);

    if (existing) {
      await ctx.db.patch(existing._id, {
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        expiresAt: args.expiresAt,
        calendarId: args.calendarId ?? existing.calendarId,
        syncEnabled: true,
        status: "active",
        lastSyncedAt: undefined,
      });
      return existing._id;
    }

    return await ctx.db.insert("calendarIntegrations", {
      workspaceId: args.workspaceId,
      provider: "google_calendar",
      accessToken: encryptedAccessToken,
      refreshToken: encryptedRefreshToken,
      expiresAt: args.expiresAt,
      calendarId: args.calendarId,
      syncEnabled: true,
      lastSyncedAt: undefined,
      status: "active",
      connectedAt: Date.now(),
    });
  },
});

export const disconnectCalendar = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceAdmin(ctx, args.workspaceId);

    const integration = await ctx.db
      .query("calendarIntegrations")
      .withIndex("by_workspace_provider", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("provider", "google_calendar")
      )
      .first();

    if (!integration) throw new Error("No calendar integration found");

    await ctx.db.patch(integration._id, {
      status: "disconnected",
      accessToken: "",
      refreshToken: "",
      syncEnabled: false,
    });

    return { success: true };
  },
});

export const toggleSyncEnabled = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    syncEnabled: v.boolean(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceAdmin(ctx, args.workspaceId);

    const integration = await ctx.db
      .query("calendarIntegrations")
      .withIndex("by_workspace_provider", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("provider", "google_calendar")
      )
      .first();

    if (!integration) throw new Error("No calendar integration found");

    await ctx.db.patch(integration._id, {
      syncEnabled: args.syncEnabled,
    });

    return { success: true };
  },
});

// ─── Internal (for actions/crons — no auth context) ─────────

/**
 * Internal mutation to save calendar tokens from OAuth callback.
 * Does NOT call authorizeWorkspaceAdmin because OAuth callbacks
 * have no auth context — the workspaceId comes from the state param
 * which was set during the OAuth flow initiation.
 */
export const connectCalendarFromOAuth = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    accessToken: v.string(),
    refreshToken: v.string(),
    expiresAt: v.number(),
    calendarId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("calendarIntegrations")
      .withIndex("by_workspace_provider", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("provider", "google_calendar")
      )
      .first();

    const encryptedAccessToken = await encrypt(args.accessToken);
    const encryptedRefreshToken = await encrypt(args.refreshToken);

    if (existing) {
      await ctx.db.patch(existing._id, {
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        expiresAt: args.expiresAt,
        calendarId: args.calendarId ?? existing.calendarId,
        syncEnabled: true,
        status: "active",
        lastSyncedAt: undefined,
      });
      return existing._id;
    }

    return await ctx.db.insert("calendarIntegrations", {
      workspaceId: args.workspaceId,
      provider: "google_calendar",
      accessToken: encryptedAccessToken,
      refreshToken: encryptedRefreshToken,
      expiresAt: args.expiresAt,
      calendarId: args.calendarId,
      syncEnabled: true,
      lastSyncedAt: undefined,
      status: "active",
      connectedAt: Date.now(),
    });
  },
});

export const getIntegrationForSync = internalQuery({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const integration = await ctx.db
      .query("calendarIntegrations")
      .withIndex("by_workspace_provider", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("provider", "google_calendar")
      )
      .first();

    if (!integration) return null;

    // Decrypt tokens for internal action use
    return {
      ...integration,
      accessToken: await decrypt(integration.accessToken),
      refreshToken: integration.refreshToken ? await decrypt(integration.refreshToken) : undefined,
    };
  },
});

export const updateCalendarTokens = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    accessToken: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    const integration = await ctx.db
      .query("calendarIntegrations")
      .withIndex("by_workspace_provider", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("provider", "google_calendar")
      )
      .first();

    if (!integration) throw new Error("No calendar integration found");

    const encryptedAccessToken = await encrypt(args.accessToken);

    await ctx.db.patch(integration._id, {
      accessToken: encryptedAccessToken,
      expiresAt: args.expiresAt,
      status: "active",
    });

    return { success: true };
  },
});

export const markCalendarSynced = internalMutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const integration = await ctx.db
      .query("calendarIntegrations")
      .withIndex("by_workspace_provider", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("provider", "google_calendar")
      )
      .first();

    if (!integration) throw new Error("No calendar integration found");

    await ctx.db.patch(integration._id, {
      lastSyncedAt: Date.now(),
    });

    return { success: true };
  },
});

export const updateScheduledPostGoogleEvent = internalMutation({
  args: {
    postId: v.id("scheduledPosts"),
    googleCalendarEventId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const post = await ctx.db.get(args.postId);
    if (!post) throw new Error("Scheduled post not found");

    await ctx.db.patch(args.postId, {
      googleCalendarEventId: args.googleCalendarEventId,
    });

    return { success: true };
  },
});

export const markIntegrationExpired = internalMutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const integration = await ctx.db
      .query("calendarIntegrations")
      .withIndex("by_workspace_provider", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("provider", "google_calendar")
      )
      .first();

    if (!integration) throw new Error("No calendar integration found");

    await ctx.db.patch(integration._id, {
      status: "expired",
    });

    return { success: true };
  },
});

export const getActiveCalendarIntegrations = internalQuery({
  args: {},
  handler: async (ctx) => {
    // SECURITY FIX: Return only non-sensitive fields for cron scheduling
    const allIntegrations = await ctx.db
      .query("calendarIntegrations")
      .collect();

    return allIntegrations
      .filter((i) => i.syncEnabled && i.status === "active")
      .map((i) => ({
        workspaceId: i.workspaceId,
        syncEnabled: i.syncEnabled,
        status: i.status,
        // NEVER return accessToken or refreshToken from this query
      }));
  },
});

// ─── Internal queries for sync action ────────────────────────

export const getUnsyncedScheduledPosts = internalQuery({
  args: { workspaceId: v.id("workspaces"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const posts = await ctx.db
      .query("scheduledPosts")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("status", "scheduled")
      )
      .take(args.limit ?? 50);

    return posts.filter((p) => !p.googleCalendarEventId);
  },
});

export const getCancelledPostsWithEvents = internalQuery({
  args: { workspaceId: v.id("workspaces"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const allPosts = await ctx.db
      .query("scheduledPosts")
      .withIndex("by_workspace_status", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .take(args.limit ?? 50);

    return allPosts.filter(
      (p) =>
        (p.status === "cancelled" || p.status === "failed") &&
        p.googleCalendarEventId,
    );
  },
});

export const getDraftForPost = internalQuery({
  args: { draftId: v.id("contentDrafts") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.draftId);
  },
});