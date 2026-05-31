"use client";

import { ConvexClientProvider } from "@/lib/convex-client";
import { WorkspaceProvider } from "@/lib/workspace-context";
import { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ConvexClientProvider>
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </ConvexClientProvider>
  );
}