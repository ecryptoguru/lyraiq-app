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

export default function FeedPage() {
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();
  const episodes = useQuery(
    api.memory.queries.getEpisodic,
    workspaceId ? { workspaceId, limit: 50 } : "skip",
  );

  if (isWorkspaceLoading || episodes === undefined) {
    return (
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Feed</h1>
          <p className="text-muted-foreground">
            Real-time activity stream from all marketing pods
          </p>
        </div>
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Loading activity...
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Feed</h1>
        <p className="text-muted-foreground">
          Real-time activity stream from all marketing pods
        </p>
      </div>

      {!episodes || episodes.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Activity Feed</CardTitle>
            <CardDescription>
              Events from your marketing pods will appear here
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              No activity yet. Start a campaign to see pod activity here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">
            Recent Events ({episodes.length})
          </h2>
          {episodes.map((episode: { _id: string; podName: string; eventType: string; summary: string; createdAt: number; decayedAt?: number }) => (
            <Card key={episode._id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    {episode.podName}
                  </CardTitle>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs">
                    {episode.eventType}
                  </span>
                </div>
                <CardDescription>{episode.summary}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  {new Date(episode.createdAt).toLocaleString()}
                  {episode.decayedAt && (
                    <span className="ml-2 text-orange-500">
                      &middot; Decayed
                    </span>
                  )}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}