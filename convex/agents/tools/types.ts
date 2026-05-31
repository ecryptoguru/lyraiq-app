import { Id } from "../../_generated/dataModel";
import type { DataModel } from "../../_generated/dataModel";

// Extract all table names from the DataModel
type TableNames = keyof DataModel;

/**
 * Safely cast a string workspaceId to Convex Id<"workspaces">.
 * Safe because workspaceIds come from Convex's own ID system.
 */
export function wid(s: string): Id<"workspaces"> {
  return s as unknown as Id<"workspaces">;
}

/**
 * Safely cast a string ID to a Convex table ID.
 * Safe because IDs come from Convex's own ID system.
 */
export function tid<T extends TableNames>(s: string | undefined): Id<T> | undefined {
  if (!s) return undefined;
  return s as unknown as Id<T>;
}

/**
 * Context cast for dependency graph validation.
 */
export function ctxAny<T>(ctx: T): unknown {
  return ctx as unknown;
}
