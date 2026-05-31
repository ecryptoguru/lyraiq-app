"use client";

import { useQuery } from "convex/react";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useCurrentWorkspace } from "@/lib/use-workspace";
import { ChatInterface } from "@/components/chat/chat-interface";
import { useRouter } from "next/navigation";
import { FileText, Send, DollarSign, Brain, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

function StatSkeleton() {
  return (
    <div className="h-8 w-24 animate-shimmer rounded bg-muted/50" />
  );
}

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle: React.ReactNode;
  icon: React.ReactNode;
  delay: number;
}

function StatCard({ title, value, subtitle, icon, delay }: StatCardProps) {
  return (
    <Card
      className={cn(
        "card-lift interactive animate-fade-in-up",
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold tracking-tight">
          {value}
        </div>
        <div className="text-xs text-muted-foreground mt-1">{subtitle}</div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();

  const stats = useQuery(
    api.workspaces.queries.getWorkspaceStats,
    workspaceId ? { workspaceId } : "skip"
  );
  const memoryStats = useQuery(
    api.memory.queries.getMemoryStats,
    workspaceId ? { workspaceId } : "skip"
  );

  if (isWorkspaceLoading) {
    return (
      <div className="p-6 space-y-6 animate-fade-in-up">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <div className="mt-2 space-y-2">
            <div className="h-4 w-48 animate-pulse rounded bg-muted" />
            <div className="h-8 w-32 animate-pulse rounded bg-muted" />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in-up">
      <div className="animate-fade-in-up">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Your marketing command center
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 stagger-children">
        <StatCard
          title="Drafts Pending"
          value={stats === undefined ? <StatSkeleton /> : (stats?.pendingDrafts ?? "—")}
          subtitle="Awaiting review"
          icon={<FileText className="h-4 w-4" />}
          delay={0}
        />
        <StatCard
          title="Published Today"
          value={stats === undefined ? <StatSkeleton /> : (stats?.publishedToday ?? "—")}
          subtitle="Across all platforms"
          icon={<Send className="h-4 w-4" />}
          delay={50}
        />
        <StatCard
          title="Budget Used"
          value={stats === undefined ? (
            <StatSkeleton />
          ) : (
            <>${stats?.budgetUsed?.toFixed(2) ?? "0.00"}</>
          )}
          subtitle={`of $${stats?.budgetLimit?.toFixed(2) ?? "0.00"} daily limit`}
          icon={<DollarSign className="h-4 w-4" />}
          delay={100}
        />
        <StatCard
          title="Lessons Learned"
          value={memoryStats === undefined ? <StatSkeleton /> : (memoryStats?.procedural?.total ?? "—")}
          subtitle={
            memoryStats === undefined ? (
              <div className="h-3.5 w-24 animate-shimmer rounded bg-muted/50" />
            ) : (
              `Across ${memoryStats?.procedural?.pods?.length ?? 0} pods`
            )
          }
          icon={<Brain className="h-4 w-4" />}
          delay={150}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 stagger-children">
        <ChatInterface workspaceId={workspaceId} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 stagger-children">
        <Card className="card-lift animate-fade-in-up" style={{ animationDelay: "300ms" }}>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Start a marketing task</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button onClick={() => router.push("/content")} className="w-full gap-2">
              <FileText className="h-4 w-4" />
              Create Brief
            </Button>
            <Button variant="outline" onClick={() => router.push("/inbox")} className="w-full gap-2">
              <TrendingUp className="h-4 w-4" />
              Review Drafts
            </Button>
          </CardContent>
        </Card>

        <Card className="card-lift animate-fade-in-up" style={{ animationDelay: "350ms" }}>
          <CardHeader>
            <CardTitle>Memory Overview</CardTitle>
            <CardDescription>Knowledge, events, and lessons</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Semantic (knowledge)</span>
              {memoryStats === undefined ? (
                <div className="h-4 w-16 animate-shimmer rounded bg-muted/50" />
              ) : (
                <span className="font-medium tabular-nums">{memoryStats?.semantic?.total ?? 0} entries</span>
              )}
            </div>
            <div className="h-px bg-border" />
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Episodic (events)</span>
              {memoryStats === undefined ? (
                <div className="h-4 w-28 animate-shimmer rounded bg-muted/50" />
              ) : (
                <span className="font-medium tabular-nums">
                  {memoryStats?.episodic?.active ?? 0} active, {memoryStats?.episodic?.decayed ?? 0} decayed
                </span>
              )}
            </div>
            <div className="h-px bg-border" />
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Procedural (lessons)</span>
              {memoryStats === undefined ? (
                <div className="h-4 w-16 animate-shimmer rounded bg-muted/50" />
              ) : (
                <span className="font-medium tabular-nums">{memoryStats?.procedural?.total ?? 0} lessons</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
