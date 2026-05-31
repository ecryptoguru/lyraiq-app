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

type Draft = {
  _id: string;
  podName: string;
  platform: string;
  contentType: string;
  status: string;
  createdAt: number;
};

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending_review: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
    approved: "bg-green-500/15 text-green-700 dark:text-green-400",
    published: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
    rejected: "bg-red-500/15 text-red-700 dark:text-red-400",
    revision_needed: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        colors[status] ?? "bg-gray-500/15 text-gray-700 dark:text-gray-400"
      }`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

function DraftList({ drafts, label }: { drafts: Draft[]; label: string }) {
  if (drafts.length === 0) return null;

  return (
    <div className="space-y-3 stagger-children">
      <h2 className="text-lg font-semibold animate-fade-in-up">
        {label} ({drafts.length})
      </h2>
      {drafts.map((draft, i) => (
        <Card
          key={draft._id}
          className="card-lift interactive animate-fade-in-up"
          style={{ animationDelay: `${i * 30}ms` }}
        >
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{draft.podName}</CardTitle>
              <StatusBadge status={draft.status} />
            </div>
            <CardDescription>
              {draft.platform} &middot; {draft.contentType}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Created {new Date(draft.createdAt).toLocaleDateString()}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function ContentPage() {
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();
  const drafts = useQuery(
    api.content.queries.getDrafts,
    workspaceId ? { workspaceId } : "skip",
  );

  if (isWorkspaceLoading || drafts === undefined) {
    return (
      <div className="p-6 space-y-6 animate-fade-in-up">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Content</h1>
          <p className="text-muted-foreground">
            Content drafts, reviews, and publishing
          </p>
        </div>
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Loading drafts...
          </CardContent>
        </Card>
      </div>
    );
  }

  const pending = (drafts as Draft[]).filter(
    (d) => d.status === "pending_review" || d.status === "revision_needed",
  );
  const approved = (drafts as Draft[]).filter(
    (d) => d.status === "approved",
  );
  const published = (drafts as Draft[]).filter(
    (d) => d.status === "published",
  );

  return (
    <div className="p-6 space-y-6 animate-fade-in-up">
      <div className="animate-fade-in-up">
        <h1 className="text-3xl font-bold tracking-tight">Content</h1>
        <p className="text-muted-foreground">
          Content drafts, reviews, and publishing
        </p>
      </div>

      {!drafts || drafts.length === 0 ? (
        <Card className="animate-fade-in-up">
          <CardHeader>
            <CardTitle>Content Drafts</CardTitle>
            <CardDescription>
              Your content pipeline will appear here
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              No content drafts yet. Create a brief to get started.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <DraftList drafts={pending} label="Pending Review" />
          <DraftList drafts={approved} label="Approved" />
          <DraftList drafts={published} label="Published" />
        </div>
      )}
    </div>
  );
}