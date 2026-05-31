"use client";

import { useQuery } from "convex/react";
import { api } from "@/lib/api";
import { useConvexAuth } from "@convex-dev/auth/react";

export function useCurrentUser() {
  const { isAuthenticated } = useConvexAuth();
  const user = useQuery(
    api.users.getCurrentUser.getCurrentUser,
    isAuthenticated ? {} : "skip"
  );
  return user;
}

export function useCurrentWorkspace() {
  const { isAuthenticated } = useConvexAuth();
  const user = useCurrentUser();

  const workspace = useQuery(
    api.workspaces.queries.getCurrentWorkspace,
    isAuthenticated && user ? { userId: user.id } : "skip"
  );

  return {
    workspaceId: workspace?._id ?? null,
    workspace,
    isLoading: workspace === undefined,
    isError: workspace === null,
  };
}