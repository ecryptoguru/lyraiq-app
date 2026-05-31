"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/lib/api";
import { useCurrentWorkspace } from "@/lib/use-workspace";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const PLATFORMS = ["linkedin", "x", "instagram", "youtube", "email", "blog", "substack", "medium"];

export default function CampaignsPage() {
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [objective, setObjective] = useState("");

  const briefs = useQuery(
    api.content.queries.getBriefs,
    workspaceId ? { workspaceId } : "skip",
  );

  const createBrief = useMutation(api.content.queries.createBrief);

  if (isWorkspaceLoading || briefs === undefined) {
    return (
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Campaigns</h1>
          <p className="text-muted-foreground">Manage marketing campaigns and pipelines</p>
        </div>
        <Card><CardContent className="py-8 text-center text-muted-foreground">Loading campaigns...</CardContent></Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in-up">
      <div className="flex items-center justify-between animate-fade-in-up">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Campaigns</h1>
          <p className="text-muted-foreground">Manage marketing campaigns and pipelines</p>
        </div>
        <Button onClick={() => setShowCreate(!showCreate)}>
          {showCreate ? "Cancel" : "New Brief"}
        </Button>
      </div>

      {/* Create Brief Form */}
      {showCreate && workspaceId && (
        <Card className="animate-scale-in">
          <CardHeader>
            <CardTitle>Create Brief</CardTitle>
            <CardDescription>Start a new marketing campaign brief</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Campaign name"
                className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                maxLength={200}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Objective</label>
              <textarea
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="What should this campaign achieve?"
                className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary min-h-[80px]"
                maxLength={2000}
              />
            </div>
            <Button
              disabled={!title.trim() || !objective.trim()}
              onClick={async () => {
                if (!workspaceId) return;
                await createBrief({
                  workspaceId,
                  title: title.trim(),
                  objective: objective.trim(),
                  platforms: PLATFORMS,
                });
                setTitle("");
                setObjective("");
                setShowCreate(false);
              }}
            >
              Create Brief
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Briefs List */}
      {!briefs || briefs.length === 0 ? (
        <Card className="animate-fade-in-up">
          <CardHeader>
            <CardTitle>Active Campaigns</CardTitle>
            <CardDescription>Your marketing campaigns and briefs will appear here</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              No active campaigns yet. Click &quot;New Brief&quot; to get started.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3 stagger-children">
          <h2 className="text-lg font-semibold animate-fade-in-up">Briefs ({briefs.length})</h2>
          {briefs.map((brief: { _id: string; title: string; status: string; objective: string; platforms?: string[]; targetAudience?: string; createdAt: number }, i: number) => (
            <Card
              key={brief._id}
              className="card-lift interactive animate-fade-in-up"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{brief.title}</CardTitle>
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    brief.status === "draft" ? "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400"
                    : brief.status === "in_progress" ? "bg-blue-500/15 text-blue-700 dark:text-blue-400"
                    : brief.status === "completed" ? "bg-green-500/15 text-green-700 dark:text-green-400"
                    : "bg-gray-500/15 text-gray-700 dark:text-gray-400"
                  }`}>
                    {brief.status.replace(/_/g, " ")}
                  </span>
                </div>
                <CardDescription>{brief.objective}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1">
                <div className="flex flex-wrap gap-1.5">
                  {(brief.platforms as string[])?.map((platform: string) => (
                    <span key={platform} className="rounded-md bg-muted px-2 py-0.5 text-xs">
                      {platform}
                    </span>
                  ))}
                </div>
                {brief.targetAudience && (
                  <p className="text-xs text-muted-foreground mt-2">Target: {brief.targetAudience}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Created {new Date(brief.createdAt).toLocaleDateString()}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}