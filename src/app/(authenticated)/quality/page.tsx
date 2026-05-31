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

export default function QualityPage() {
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();
  const checks = useQuery(
    api.compliance.queries.getChecks,
    workspaceId ? { workspaceId } : "skip",
  );

  if (isWorkspaceLoading || checks === undefined) {
    return (
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Quality</h1>
          <p className="text-muted-foreground">
            Compliance checks, brand safety scores, and quality gates
          </p>
        </div>
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Loading quality data...
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Quality</h1>
        <p className="text-muted-foreground">
          Compliance checks, brand safety scores, and quality gates
        </p>
      </div>

      {!checks || checks.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Quality Dashboard</CardTitle>
            <CardDescription>
              Compliance and brand safety checks will appear here
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              No quality reports yet. Checks will appear when content goes
              through the Compliance Guard pod.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">
            Compliance Checks ({checks.length})
          </h2>
          {checks.map((check: { _id: string; podName: string; verdict: string; draftId: string; brandScore?: number; complianceScore?: number; qualityScore?: number; issues?: Array<{ severity: string; type: string; description: string }>; createdAt: number }) => (
            <Card key={check._id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{check.podName}</CardTitle>
                  <VerdictBadge verdict={check.verdict} />
                </div>
                <CardDescription>
                  Draft: {check.draftId}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Brand Score</p>
                    <p className="font-medium">
                      {check.brandScore?.toFixed(1) ?? "—"}%
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Compliance</p>
                    <p className="font-medium">
                      {check.complianceScore?.toFixed(1) ?? "—"}%
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Quality</p>
                    <p className="font-medium">
                      {check.qualityScore?.toFixed(1) ?? "—"}%
                    </p>
                  </div>
                </div>
                {check.issues && check.issues.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                      Issues ({check.issues.length})
                    </p>
                    {check.issues.map((issue: { severity: string; type: string; description: string }, idx: number) => (
                      <p
                        key={idx}
                        className="text-xs text-muted-foreground"
                      >
                        [{issue.severity}] {issue.type}: {issue.description}
                      </p>
                    ))}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  {new Date(check.createdAt).toLocaleString()}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function VerdictBadge({ verdict }: { verdict: string }) {
  const colors: Record<string, string> = {
    APPROVE: "bg-green-500/15 text-green-700 dark:text-green-400",
    FLAG: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
    BLOCK: "bg-red-500/15 text-red-700 dark:text-red-400",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        colors[verdict] ?? "bg-gray-500/15 text-gray-700 dark:text-gray-400"
      }`}
    >
      {verdict}
    </span>
  );
}