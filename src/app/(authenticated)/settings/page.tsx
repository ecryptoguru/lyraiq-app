"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useCurrentWorkspace } from "@/lib/use-workspace";
import { useState, useCallback } from "react";
import { Save, Settings2 } from "lucide-react";

interface FormState {
  autonomy: string;
  budgetLimit: number;
  activeHoursStart: number;
  activeHoursEnd: number;
  telegramChatId: string;
}

function getInitialForm(workspace: { autonomyLevel?: string; dailyBudgetUsd?: number; activeHoursStart?: number; activeHoursEnd?: number; telegramChatId?: string } | null | undefined): FormState {
  return {
    autonomy: workspace?.autonomyLevel || "supervised",
    budgetLimit: workspace?.dailyBudgetUsd || 10,
    activeHoursStart: workspace?.activeHoursStart ?? 8,
    activeHoursEnd: workspace?.activeHoursEnd ?? 22,
    telegramChatId: workspace?.telegramChatId ?? "",
  };
}

interface SettingsFormProps {
  workspaceId: string;
  workspace: Record<string, unknown> | null;
}

function validateForm(form: FormState): string | null {
  if (form.budgetLimit < 1) return "Daily budget must be at least $1.";
  if (form.budgetLimit > 100_000) return "Daily budget cannot exceed $100,000.";
  if (form.activeHoursStart < 0 || form.activeHoursStart > 23) return "Start hour must be between 0 and 23.";
  if (form.activeHoursEnd < 0 || form.activeHoursEnd > 23) return "End hour must be between 0 and 23.";
  if (form.activeHoursStart === form.activeHoursEnd) return "Start and end hours cannot be the same.";
  return null;
}

function SettingsForm({ workspaceId, workspace }: SettingsFormProps) {
  const budget = useQuery(
    api.autonomy.queries.checkBudget,
    { workspaceId }
  );
  const updateAutonomy = useMutation(api.autonomy.queries.updateAutonomyLevel);
  const updateWorkspace = useMutation(api.workspaces.queries.updateWorkspace);

  const [form, setForm] = useState<FormState>(() => getInitialForm(workspace as SettingsFormProps["workspace"]));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const updateField = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (message) setMessage(null);
  }, [message]);

  const handleSave = async () => {
    const error = validateForm(form);
    if (error) {
      setMessage(error);
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      await updateAutonomy({
        workspaceId,
        newLevel: form.autonomy,
      });
      await updateWorkspace({
        workspaceId,
        dailyBudgetUsd: form.budgetLimit,
        activeHoursStart: form.activeHoursStart,
        activeHoursEnd: form.activeHoursEnd,
        ...(form.telegramChatId ? { telegramChatId: form.telegramChatId } : {}),
      });
      setMessage("Settings saved successfully!");
    } catch {
      setMessage("Failed to save settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const isError = message !== null && !message.includes("success");

  return (
    <>
      {message && (
        <div className={`animate-fade-in-up rounded-lg border p-3 text-sm ${isError ? "border-destructive/20 bg-destructive/10 text-destructive" : "border-emerald-500/20 bg-emerald-500/10 text-emerald-500"}`}>
          {message}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="card-lift">
          <CardHeader>
            <CardTitle>Autonomy Level</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4">
              {[
                { value: "supervised", label: "Supervised", desc: "Every action requires human approval" },
                { value: "auto_publish", label: "Auto-Publish", desc: "Low-risk actions auto-approve, high-risk needs approval" },
                { value: "graduated", label: "Graduated", desc: "Full autonomy, human receives summaries only" },
              ].map((option) => (
                <label key={option.value} className="flex items-start gap-3 cursor-pointer interactive rounded-lg p-2 -mx-2 hover:bg-accent/50">
                  <input
                    type="radio"
                    name="autonomy"
                    value={option.value}
                    checked={form.autonomy === option.value}
                    onChange={(e) => updateField("autonomy", e.target.value)}
                    className="mt-1 accent-primary"
                  />
                  <div>
                    <div className="font-medium text-sm">{option.label}</div>
                    <div className="text-xs text-muted-foreground">{option.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="card-lift">
          <CardHeader>
            <CardTitle>Budget</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <label className="text-sm font-medium">Daily Budget (USD)</label>
              <input
                type="number"
                value={form.budgetLimit}
                onChange={(e) => updateField("budgetLimit", Number(e.target.value))}
                min={1}
                max={100000}
                className="flex h-10 w-full max-w-xs rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
            </div>
            {budget && (
              <div className="rounded-lg border border-border p-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Spent today</span>
                  <span className="font-medium tabular-nums">${budget.spentToday?.toFixed(2) ?? "0.00"} / ${budget.dailyBudget?.toFixed(2) ?? "10.00"}</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-2 rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${Math.min(((budget.spentToday ?? 0) / (budget.dailyBudget ?? 10)) * 100, 100)}%` }}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="card-lift">
          <CardHeader>
            <CardTitle>Active Hours</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="grid gap-2">
                <label className="text-sm font-medium">Start</label>
                <input
                  type="number"
                  value={form.activeHoursStart}
                  onChange={(e) => updateField("activeHoursStart", Number(e.target.value))}
                  min={0}
                  max={23}
                  className="flex h-10 w-20 rounded-lg border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <span className="mt-6 text-sm text-muted-foreground">to</span>
              <div className="grid gap-2">
                <label className="text-sm font-medium">End</label>
                <input
                  type="number"
                  value={form.activeHoursEnd}
                  onChange={(e) => updateField("activeHoursEnd", Number(e.target.value))}
                  min={0}
                  max={23}
                  className="flex h-10 w-20 rounded-lg border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-lift">
          <CardHeader>
            <CardTitle>Notifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2">
              <label className="text-sm font-medium">Telegram Chat ID</label>
              <input
                type="text"
                value={form.telegramChatId}
                onChange={(e) => updateField("telegramChatId", e.target.value)}
                placeholder="Enter your Telegram chat ID"
                className="flex h-10 w-full max-w-xs rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              />
              <p className="text-xs text-muted-foreground">
                Send <code className="rounded bg-muted px-1 py-0.5 text-xs font-mono">/start</code> to the LyraIQ bot to get your chat ID
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Button
        onClick={handleSave}
        disabled={saving || !!validateForm(form)}
        className="gap-2"
      >
        <Save className="h-4 w-4" />
        {saving ? "Saving..." : "Save Settings"}
      </Button>
    </>
  );
}

export default function SettingsPage() {
  const { workspaceId, workspace, isLoading: isWorkspaceLoading } = useCurrentWorkspace();

  if (isWorkspaceLoading) {
    return (
      <div className="p-6 space-y-6 animate-fade-in-up">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in-up">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
          <Settings2 className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground">Workspace configuration and preferences</p>
        </div>
      </div>

      {workspaceId && (
        <SettingsForm
          key={workspaceId}
          workspaceId={workspaceId}
          workspace={workspace}
        />
      )}
    </div>
  );
}
