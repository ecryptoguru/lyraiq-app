"use client";

import { useQuery } from "convex/react";
import { api } from "@/lib/api";
import { useCurrentWorkspace } from "@/lib/use-workspace";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function MemoryPage() {
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();
  const memoryStats = useQuery(
    api.memory.queries.getMemoryStats,
    workspaceId ? { workspaceId } : "skip",
  );

  if (isWorkspaceLoading || memoryStats === undefined) {
    return (
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Memory</h1>
          <p className="text-muted-foreground">
            Episodic, procedural, and semantic memory banks
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="py-8 text-center text-muted-foreground">
                Loading...
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const episodic = memoryStats?.episodic;
  const procedural = memoryStats?.procedural;
  const semantic = memoryStats?.semantic;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Memory</h1>
        <p className="text-muted-foreground">
          Episodic, procedural, and semantic memory banks
        </p>
      </div>

      {!memoryStats ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No memory data available. Start using pods to build up memory.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Episodic</CardTitle>
              <CardDescription>Event logs with decay</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-2xl font-bold">
                {episodic?.total ?? 0}
              </div>
              <p className="text-sm text-muted-foreground">
                {episodic?.active ?? 0} active &middot;{" "}
                {episodic?.decayed ?? 0} decayed
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Procedural</CardTitle>
              <CardDescription>Lessons learned by pods</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-2xl font-bold">
                {procedural?.total ?? 0}
              </div>
              <p className="text-sm text-muted-foreground">
                Across {procedural?.pods?.length ?? 0} pods &middot;{" "}
                {procedural?.totalApplied ?? 0} total applications
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Semantic</CardTitle>
              <CardDescription>RAG-loaded knowledge entries</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-2xl font-bold">
                {semantic?.total ?? 0}
              </div>
              <p className="text-sm text-muted-foreground">
                {semantic?.categories?.length ?? 0} categories
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}