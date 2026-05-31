import { QueryCtx } from "../_generated/server";
import { Id } from "../_generated/dataModel";

/**
 * ═══ AUTHORIZATION MIDDLEWARE ═══
 * 
 * Every query/mutation that takes a workspaceId MUST call one of these
 * functions to verify the authenticated user owns or is a member of
 * the workspace. This prevents IDOR (Insecure Direct Object Reference).
 * 
 * Usage:
 *   // In query/mutation handler:
 *   const { userId, workspace } = await authorizeWorkspace(ctx, args.workspaceId);
 *   // OR for mutations that don't take workspaceId but need auth:
 *   const userId = await getAuthenticatedUserId(ctx);
 */

/** Get authenticated user ID or throw */
export async function getAuthenticatedUserId(ctx: QueryCtx): Promise<string> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Authentication required");
  }
  return identity.subject;
}

/** Verify user is authenticated — returns identity or throws */
export async function requireAuth(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Authentication required");
  }
  return identity;
}

/** 
 * Verify the authenticated user owns or is a member of the workspace.
 * Returns workspace + userId. Throws on auth failure.
 */
export async function authorizeWorkspace(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
) {
  const userId = await getAuthenticatedUserId(ctx);

  // Check ownership first (fast path — O(1) index lookup)
  const workspace = await ctx.db.get(workspaceId);
  if (!workspace) {
    throw new Error("Workspace not found");
  }

  if (workspace.ownerId === userId) {
    return { userId, workspace, role: "owner" as const };
  }

  // Check membership (owner, admin, editor, viewer)
  const member = await ctx.db
    .query("workspaceMembers")
    .withIndex("by_workspace_user", (q) =>
      q.eq("workspaceId", workspaceId).eq("userId", userId)
    )
    .first();

  if (!member) {
    throw new Error("Access denied: not a member of this workspace");
  }

  if (!member.acceptedAt) {
    throw new Error("Access denied: invitation not yet accepted");
  }

  return { userId, workspace, role: member.role };
}

/** 
 * Less strict: just check user is authenticated and workspace exists.
 * Used for public-facing but still authenticated endpoints.
 */
export async function authorizeWorkspaceView(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
) {
  const userId = await getAuthenticatedUserId(ctx);
  const workspace = await ctx.db.get(workspaceId);
  if (!workspace) {
    throw new Error("Workspace not found");
  }

  // Owner can always view
  if (workspace.ownerId === userId) {
    return { userId, workspace, role: "owner" as const };
  }

  // Check membership
  const member = await ctx.db
    .query("workspaceMembers")
    .withIndex("by_workspace_user", (q) =>
      q.eq("workspaceId", workspaceId).eq("userId", userId)
    )
    .first();

  if (!member) {
    throw new Error("Access denied: not a member of this workspace");
  }

  return { userId, workspace, role: member.role };
}

/**
 * Require that the user has write access (owner, admin, or editor).
 * Viewers can only read, not write.
 */
export async function authorizeWorkspaceWrite(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
) {
  const auth = await authorizeWorkspace(ctx, workspaceId);
  
  if (auth.role === "viewer") {
    throw new Error("Access denied: viewers cannot modify resources");
  }

  return auth;
}

/**
 * Require that the user is owner or admin.
 * Used for sensitive operations like deleting resources,
 * changing workspace settings, managing members.
 */
export async function authorizeWorkspaceAdmin(
  ctx: QueryCtx,
  workspaceId: Id<"workspaces">,
) {
  const auth = await authorizeWorkspace(ctx, workspaceId);
  
  if (auth.role !== "owner" && auth.role !== "admin") {
    throw new Error("Access denied: admin or owner role required");
  }

  return auth;
}

/**
 * Authorize a resource's workspace ownership.
 * Useful when you have a resource ID (e.g., draftId) and need to
 * verify the resource belongs to a workspace the user can access.
 */
export async function authorizeResourceWorkspace(
  ctx: QueryCtx,
  resource: { workspaceId: Id<"workspaces"> },
) {
  return authorizeWorkspace(ctx, resource.workspaceId);
}