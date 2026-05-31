// ═══ PLUGIN REGISTRY ═══
// Central registry for platform plugins.
// Routes platform identifiers to the correct adapter (mock or real).
// Also contains internal mutations for persisting publish/schedule results.

import { query, mutation, internalQuery, internalMutation, internalAction } from "../_generated/server";
import { v } from "convex/values";
import { internal } from "../_generated/api";
import { authorizeWorkspaceView, authorizeWorkspaceAdmin } from "../lib/auth";
import { encrypt, decrypt } from "../lib/crypto";
import type { Platform, PlatformPlugin, Media } from "./types";
import { MOCK_PLUGINS } from "./mock/index";
import { realTelegramPlugin } from "./real/telegram";

/** Valid platform identifiers that can be connected */
const VALID_PLATFORMS = new Set([
  ...Object.keys(MOCK_PLUGINS),
  ...Object.keys(REAL_PLUGINS),
]);

// ═══ PLUGIN REGISTRY ═══

/** All real (non-mock) plugins keyed by platform */
const REAL_PLUGINS: Partial<Record<Platform, PlatformPlugin>> = {
  telegram: realTelegramPlugin,
};

/**
 * Get the plugin adapter for a given platform.
 * Falls back to mock plugin if no real adapter is available.
 *
 * @param platform - The platform identifier
 * @param preferReal - If true, returns real adapter when available (default: true)
 * @returns The PlatformPlugin for the given platform
 * @throws Error if platform is not supported
 */
export function getPlugin(platform: string, preferReal = true): PlatformPlugin {
  // Try real adapter first if preferred
  if (preferReal) {
    const realPlugin = REAL_PLUGINS[platform as Platform];
    if (realPlugin) return realPlugin;
  }

  // Fall back to mock adapter
  const mockPlugin = (MOCK_PLUGINS as Record<string, PlatformPlugin>)[platform];
  if (mockPlugin) return mockPlugin;

  throw new Error(`Unsupported platform: ${platform}. Supported: ${Object.keys(MOCK_PLUGINS).join(", ")}`);
}

/**
 * Check if a platform has a real (non-mock) adapter available.
 */
export function hasRealAdapter(platform: string): boolean {
  return platform in REAL_PLUGINS;
}

/**
 * Get all supported platform identifiers.
 */
export function getSupportedPlatforms(): Platform[] {
  const allPlatforms = new Set<Platform>([
    ...Object.keys(MOCK_PLUGINS) as Platform[],
    ...Object.keys(REAL_PLUGINS) as Platform[],
  ]);
  return Array.from(allPlatforms);
}

// ═══ INTERNAL MUTATIONS — Used by mock plugins to persist results ═══

/** Record a published post to the database */
export const recordPublish = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    platform: v.string(),
    platformPostId: v.string(),
    content: v.string(),
    mediaUrls: v.optional(v.array(v.string())),
    publishedAt: v.number(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("publishedPosts", {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      platform: args.platform,
      platformPostId: args.platformPostId,
      content: args.content,
      mediaUrls: args.mediaUrls,
      engagementMetrics: undefined, // Populated later via polling
      publishedAt: args.publishedAt,
    });
  },
});

/** Update a draft's status (e.g., to "published") */
export const updateDraftStatus = internalMutation({
  args: {
    draftId: v.id("contentDrafts"),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.draftId, {
      status: args.status as "draft" | "pending_review" | "approved" | "published" | "rejected" | "revision_needed",
      updatedAt: Date.now(),
    });
  },
});

/** Record a scheduled post to the database */
export const recordSchedule = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    platform: v.string(),
    scheduledAt: v.number(),
    originalTime: v.number(),
    status: v.union(v.literal("scheduled"), v.literal("publishing"), v.literal("published"), v.literal("failed"), v.literal("cancelled")),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("scheduledPosts", {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      platform: args.platform,
      scheduledAt: args.scheduledAt,
      originalTime: args.originalTime,
      status: args.status as "scheduled" | "publishing" | "published" | "failed" | "cancelled",
      platformPostId: undefined,
      errorMessage: args.errorMessage,
      publishedAt: undefined,
      createdAt: Date.now(),
    });
  },
});

// ═══ PUBLIC MUTATIONS ═══

/** Connect a platform account to a workspace. Encrypts tokens at rest. */
export const connectPlatform = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    platform: v.string(),
    accessToken: v.string(),
    refreshToken: v.optional(v.string()),
    expiresAt: v.optional(v.number()),
    platformUserId: v.optional(v.string()),
    platformAccountId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspaceAdmin(ctx, args.workspaceId);

    if (!VALID_PLATFORMS.has(args.platform)) {
      throw new Error(
        `Unsupported platform: ${args.platform}. Supported: ${Array.from(VALID_PLATFORMS).join(", ")}`
      );
    }

    const encryptedAccessToken = await encrypt(args.accessToken);
    const encryptedRefreshToken = args.refreshToken
      ? await encrypt(args.refreshToken)
      : undefined;

    const existing = await ctx.db
      .query("platformConnections")
      .withIndex("by_workspace_platform", (q) =>
        q.eq("workspaceId", args.workspaceId).eq("platform", args.platform)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        expiresAt: args.expiresAt,
        platformUserId: args.platformUserId,
        platformAccountId: args.platformAccountId,
        status: "active",
        connectedAt: Date.now(),
      });
      return existing._id;
    }

    return await ctx.db.insert("platformConnections", {
      workspaceId: args.workspaceId,
      platform: args.platform,
      accessToken: encryptedAccessToken,
      refreshToken: encryptedRefreshToken,
      expiresAt: args.expiresAt,
      platformUserId: args.platformUserId,
      platformAccountId: args.platformAccountId,
      status: "active",
      connectedAt: Date.now(),
    });
  },
});

// ═══ PUBLIC QUERIES ═══

/** Get platform constraints for a specific platform */
export const getPlatformConstraints = query({
  args: { platform: v.string() },
  handler: async (_ctx, args) => {
    try {
      const plugin = getPlugin(args.platform);
      return plugin.constraints;
    } catch {
      return null;
    }
  },
});

/** Get all supported platforms with their constraints */
export const getAllPlatformConstraints = query({
  args: {},
  handler: async () => {
    const platforms = getSupportedPlatforms();
    return platforms.map((p) => {
      const plugin = getPlugin(p);
      return {
        platform: p,
        name: plugin.name,
        constraints: plugin.constraints,
        hasRealAdapter: hasRealAdapter(p),
      };
    });
  },
});

/** Get platform connection status for a workspace (client-safe: no tokens) */
export const getPlatformConnections = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const connections = await ctx.db
      .query("platformConnections")
      .withIndex("by_workspace_platform", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();

    // SECURITY: Never return accessToken or refreshToken to client
    return connections.map((c) => ({
      platform: c.platform,
      status: c.status,
      connectedAt: c.connectedAt,
      platformUserId: c.platformUserId,
      platformAccountId: c.platformAccountId,
    }));
  },
});

/** Internal query that returns decrypted credentials for server actions */
export const getPlatformConnectionCreds = internalQuery({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const connections = await ctx.db
      .query("platformConnections")
      .withIndex("by_workspace_platform", (q) =>
        q.eq("workspaceId", args.workspaceId)
      )
      .collect();

    return Promise.all(
      connections.map(async (c) => ({
        platform: c.platform,
        status: c.status,
        connectedAt: c.connectedAt,
        platformUserId: c.platformUserId,
        platformAccountId: c.platformAccountId,
        accessToken: c.accessToken ? await decrypt(c.accessToken) : undefined,
        refreshToken: c.refreshToken ? await decrypt(c.refreshToken) : undefined,
        expiresAt: c.expiresAt,
      }))
    );
  },
});

// ═══ PUBLIC ACTIONS ═══

/** Publish content to a platform using the appropriate adapter */
export const publishToPlatform = internalAction({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    platform: v.string(),
    content: v.string(),
    media: v.optional(v.array(v.object({
      url: v.string(),
      type: v.string(),
      altText: v.optional(v.string()),
    }))),
    preferReal: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    // Look up platform connection for credentials (internal — decrypted)
    const connections = await ctx.runQuery(
      internal.plugins.registry.getPlatformConnectionCreds,
      { workspaceId: args.workspaceId }
    );

    const connection = connections.find((c: { platform: string }) => c.platform === args.platform);
    const creds = connection?.accessToken
      ? {
          accessToken: connection.accessToken,
          refreshToken: connection.refreshToken ?? undefined,
          expiresAt: connection.expiresAt ?? undefined,
          platformUserId: connection.platformUserId ?? undefined,
          platformAccountId: connection.platformAccountId ?? undefined,
        }
      : { accessToken: "mock_token" };

    let plugin: PlatformPlugin;
    try {
      plugin = getPlugin(args.platform, args.preferReal ?? true);
    } catch (err) {
      return {
        success: false,
        platformPostId: "",
        publishedAt: Date.now(),
        error: err instanceof Error ? err.message : String(err),
      };
    }

    return await plugin.publish(ctx, {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      content: args.content,
      media: (args.media ?? []) as Media[],
      creds,
    });
  },
});

/** Schedule content for a platform using the appropriate adapter */
export const scheduleOnPlatform = internalAction({
  args: {
    workspaceId: v.id("workspaces"),
    draftId: v.id("contentDrafts"),
    platform: v.string(),
    content: v.string(),
    media: v.optional(v.array(v.object({
      url: v.string(),
      type: v.string(),
      altText: v.optional(v.string()),
    }))),
    scheduledAt: v.number(),
    preferReal: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const connections = await ctx.runQuery(
      internal.plugins.registry.getPlatformConnectionCreds,
      { workspaceId: args.workspaceId }
    );

    const connection = connections.find((c: { platform: string }) => c.platform === args.platform);
    const creds = connection?.accessToken
      ? {
          accessToken: connection.accessToken,
          refreshToken: connection.refreshToken ?? undefined,
          expiresAt: connection.expiresAt ?? undefined,
          platformUserId: connection.platformUserId ?? undefined,
          platformAccountId: connection.platformAccountId ?? undefined,
        }
      : { accessToken: "mock_token" };

    let plugin: PlatformPlugin;
    try {
      plugin = getPlugin(args.platform, args.preferReal ?? true);
    } catch (err) {
      return {
        success: false,
        platformPostId: "",
        scheduledAt: args.scheduledAt,
        error: err instanceof Error ? err.message : String(err),
      };
    }

    return await plugin.schedule(ctx, {
      workspaceId: args.workspaceId,
      draftId: args.draftId,
      content: args.content,
      media: (args.media ?? []) as Media[],
      scheduledAt: args.scheduledAt,
      creds,
    });
  },
});

/** Poll for mentions on a platform */
export const pollPlatformMentions = internalAction({
  args: {
    workspaceId: v.id("workspaces"),
    platform: v.string(),
    since: v.number(),
    preferReal: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const connections = await ctx.runQuery(
      internal.plugins.registry.getPlatformConnectionCreds,
      { workspaceId: args.workspaceId }
    );

    const connection = connections.find((c: { platform: string }) => c.platform === args.platform);
    if (!connection?.accessToken) {
      return []; // No connection = no mentions to poll
    }

    const creds = {
      accessToken: connection.accessToken,
      refreshToken: connection.refreshToken ?? undefined,
      expiresAt: connection.expiresAt ?? undefined,
      platformUserId: connection.platformUserId ?? undefined,
      platformAccountId: connection.platformAccountId ?? undefined,
    };

    let plugin: PlatformPlugin;
    try {
      plugin = getPlugin(args.platform, args.preferReal ?? true);
    } catch (err) {
      return [];
    }

    return await plugin.pollMentions(ctx, {
      workspaceId: args.workspaceId,
      creds,
      since: args.since,
    });
  },
});