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

export default function DebugPage() {
  const { workspaceId, isLoading: wsLoading } = useCurrentWorkspace();
  const costSummary = useQuery(
    api.observability.queries.getCostSummary,
    workspaceId ? { workspaceId } : "skip",
  );
  const traces = useQuery(
    api.observability.queries.getTraces,
    workspaceId ? { workspaceId, limit: 20 } : "skip",
  );

  const isLoading = wsLoading || costSummary === undefined || traces === undefined;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Debug</h1>
        <p className="text-muted-foreground">
          System diagnostics, agent traces, and prompt inspection
        </p>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Loading system data...
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Cost Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Cost Summary</CardTitle>
              <CardDescription>
                Token usage and spend across all pods
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {costSummary && costSummary.totalTraces > 0 ? (
                <>
                  <div className="flex items-center justify-between text-sm">
                    <span>Total Traces</span>
                    <span className="text-muted-foreground">
                      {costSummary.totalTraces}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span>Total Cost</span>
                    <span className="text-muted-foreground">
                      ${costSummary.totalCost?.toFixed(2) ?? "0.00"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span>Total Tokens</span>
                    <span className="text-muted-foreground">
                      {costSummary.totalTokens?.toLocaleString() ?? 0}
                    </span>
                  </div>
                  {costSummary.byPod &&
                    Object.entries(costSummary.byPod).map(
                      ([podName, data]: [string, { count: number; cost?: number }]) => (
                        <div
                          key={podName}
                          className="flex items-center justify-between text-sm pt-1 border-t"
                        >
                          <span>{podName}</span>
                          <span className="text-muted-foreground">
                            {data.count} calls &middot; $
                            {data.cost?.toFixed(2) ?? "0.00"}
                          </span>
                        </div>
                      ),
                    )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No cost data available. Traces will appear here once pods
                  start running.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Recent Traces */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Traces</CardTitle>
              <CardDescription>
                Latest agent execution traces
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {traces && traces.length > 0 ? (
                traces.map((trace: { _id: string; podName: string; model: string; inputTokens: number; outputTokens: number; totalCost?: number; latencyMs: number }) => (
                  <div
                    key={trace._id}
                    className="flex items-start justify-between gap-4 py-2 border-b last:border-b-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {trace.podName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {trace.model} &middot;{" "}
                        {trace.inputTokens + trace.outputTokens} tokens
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm">
                        ${trace.totalCost?.toFixed(4) ?? "0.00"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {trace.latencyMs}ms
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  No traces recorded yet. Traces will appear here once pods
                  start executing.
                </p>
              )}
            </CardContent>
          </Card>

          {/* System Status (static) */}
          <Card>
            <CardHeader>
              <CardTitle>System Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Convex Connection</span>
                <span className="text-green-600 dark:text-green-400">
                  Connected
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>Agent Runtime</span>
                <span className="text-muted-foreground">Initialized</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>Telegram Bot</span>
                <span className="text-muted-foreground">Not connected</span>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}