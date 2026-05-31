"use client";

import { createContext, useContext, useMemo } from "react";
import { useCurrentWorkspace } from "./use-workspace";

interface WorkspaceContextValue {
  workspaceId: string | null;
  workspace: Record<string, unknown> | null;
  isLoading: boolean;
  isError: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { workspaceId, workspace, isLoading, isError } = useCurrentWorkspace();

  const value = useMemo(
    () => ({ workspaceId, workspace, isLoading, isError }),
    [workspaceId, workspace, isLoading, isError]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return ctx;
}
