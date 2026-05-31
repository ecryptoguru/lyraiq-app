"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useCurrentWorkspace } from "@/lib/use-workspace";
import { useState } from "react";

function formatICP(icp: Record<string, unknown> | null | undefined): string {
  if (!icp || typeof icp !== "object") return "Not set yet";
  const entries = Object.entries(icp).filter(([, v]) => v != null && v !== "");
  if (entries.length === 0) return "Not set yet";
  return entries
    .map(([key, val]) => {
      const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
      const value = typeof val === "object" ? JSON.stringify(val) : String(val);
      return `${label}: ${value}`;
    })
    .join(" · ");
}

export default function BrandKitPage() {
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();
  const [isCreating, setIsCreating] = useState(false);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  const brandContext = useQuery(
    api.brandContext.crud.get,
    workspaceId ? { workspaceId } : "skip"
  );

  const createBrand = useMutation(api.brandContext.crud.create);
  const updateSection = useMutation(api.brandContext.crud.updateSection);
  const deleteBrand = useMutation(api.brandContext.crud.remove);

  const handleCreate = async () => {
    if (!workspaceId) return;
    setIsCreating(true);
    try {
      await createBrand({
        workspaceId,
        productName: "My Product",
        productOneLiner: "Enter your product one-liner here",
        primaryICP: { description: "Describe your ideal customer" },
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleEditSave = async (section: string) => {
    if (!brandContext?._id) return;
    await updateSection({
      brandContextId: brandContext._id,
      section,
      value: editValue,
    });
    setEditingSection(null);
    setEditValue("");
  };

  const handleEditStart = (section: string, currentValue: string | null | undefined) => {
    setEditingSection(section);
    setEditValue(currentValue ?? "");
  };

  const handleDelete = async () => {
    if (!brandContext?._id) return;
    if (!confirm("Are you sure you want to delete your brand kit? This cannot be undone.")) return;
    await deleteBrand({ brandContextId: brandContext._id });
  };

  if (isWorkspaceLoading) {
    return (
      <div className="p-6 space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Brand Kit</h1>
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  const stringSections = [
    { key: "productName", label: "Product Name", value: brandContext?.productName ?? null },
    { key: "productOneLiner", label: "One-Liner", value: brandContext?.productOneLiner ?? null },
    { key: "positioningStatement", label: "Positioning Statement", value: brandContext?.positioningStatement ?? null },
    { key: "brandVoice", label: "Brand Voice", value: brandContext?.brandVoice ?? null },
    { key: "language", label: "Language", value: brandContext?.language ?? null },
  ];

  const icpValue = formatICP(brandContext?.primaryICP);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Brand Kit</h1>
          <p className="text-muted-foreground">Your 12-section Brand Brain — the source of truth for all marketing</p>
        </div>
        {brandContext && (
          <button
            onClick={handleDelete}
            className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30 transition-colors"
          >
            Delete Brand Kit
          </button>
        )}
      </div>

      {!brandContext ? (
        <Card>
          <CardHeader>
            <CardTitle>Get Started</CardTitle>
            <CardDescription>Set up your brand context to power all marketing pods</CardDescription>
          </CardHeader>
          <CardContent>
            <button
              onClick={handleCreate}
              disabled={isCreating || !workspaceId}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {isCreating ? "Creating..." : "Initialize Brand Kit"}
            </button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {stringSections.map((section) => (
            <Card key={section.key}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{section.label}</CardTitle>
                  {editingSection !== section.key && (
                    <button
                      onClick={() => handleEditStart(section.key, section.value)}
                      className="rounded px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                    >
                      Edit
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {editingSection === section.key ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEditSave(section.key)}
                        className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => { setEditingSection(null); setEditValue(""); }}
                        className="rounded-md border border-input px-2.5 py-1 text-xs font-medium hover:bg-accent"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {section.value || "Not set yet"}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}

          {/* ICP Card with readable formatting */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Ideal Customer Profile</CardTitle>
                {editingSection !== "primaryICP" && (
                  <button
                    onClick={() => handleEditStart("primaryICP", typeof brandContext?.primaryICP === "object" ? JSON.stringify(brandContext?.primaryICP, null, 2) : String(brandContext?.primaryICP ?? ""))}
                    className="rounded px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  >
                    Edit
                  </button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {editingSection === "primaryICP" ? (
                <div className="space-y-2">
                  <textarea
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    rows={4}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                    placeholder="JSON format for ICP"
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleEditSave("primaryICP")}
                      className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => { setEditingSection(null); setEditValue(""); }}
                      className="rounded-md border border-input px-2.5 py-1 text-xs font-medium hover:bg-accent"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{icpValue}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Value Propositions</CardTitle>
                {editingSection !== "valueProps" && (
                  <button
                    onClick={() => handleEditStart("valueProps", JSON.stringify(brandContext.valueProps ?? []))}
                    className="rounded px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  >
                    Edit
                  </button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {editingSection === "valueProps" ? (
                <div className="space-y-2">
                  <textarea
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    rows={4}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                    placeholder='["Value 1", "Value 2"]'
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button onClick={() => handleEditSave("valueProps")} className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90">Save</button>
                    <button onClick={() => { setEditingSection(null); setEditValue(""); }} className="rounded-md border border-input px-2.5 py-1 text-xs font-medium hover:bg-accent">Cancel</button>
                  </div>
                </div>
              ) : brandContext?.valueProps?.length ? (
                <ul className="space-y-1">
                  {brandContext.valueProps.map((vp: string, i: number) => (
                    <li key={i} className="text-sm text-muted-foreground">• {vp}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Not set yet</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Differentiators</CardTitle>
                {editingSection !== "differentiators" && (
                  <button
                    onClick={() => handleEditStart("differentiators", JSON.stringify(brandContext.differentiators ?? []))}
                    className="rounded px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  >
                    Edit
                  </button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {editingSection === "differentiators" ? (
                <div className="space-y-2">
                  <textarea
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    rows={4}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                    placeholder='["Diff 1", "Diff 2"]'
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button onClick={() => handleEditSave("differentiators")} className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90">Save</button>
                    <button onClick={() => { setEditingSection(null); setEditValue(""); }} className="rounded-md border border-input px-2.5 py-1 text-xs font-medium hover:bg-accent">Cancel</button>
                  </div>
                </div>
              ) : brandContext?.differentiators?.length ? (
                <ul className="space-y-1">
                  {brandContext.differentiators.map((d: string, i: number) => (
                    <li key={i} className="text-sm text-muted-foreground">• {d}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Not set yet</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Active Channels</CardTitle>
                {editingSection !== "activeChannels" && (
                  <button
                    onClick={() => handleEditStart("activeChannels", JSON.stringify(brandContext.activeChannels ?? []))}
                    className="rounded px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  >
                    Edit
                  </button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {editingSection === "activeChannels" ? (
                <div className="space-y-2">
                  <textarea
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    rows={4}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                    placeholder='["linkedin", "x", "email"]'
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button onClick={() => handleEditSave("activeChannels")} className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90">Save</button>
                    <button onClick={() => { setEditingSection(null); setEditValue(""); }} className="rounded-md border border-input px-2.5 py-1 text-xs font-medium hover:bg-accent">Cancel</button>
                  </div>
                </div>
              ) : brandContext?.activeChannels?.length ? (
                <div className="flex flex-wrap gap-2">
                  {brandContext.activeChannels.map((ch: string, i: number) => (
                    <span key={i} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{ch}</span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Not set yet</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}