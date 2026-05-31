"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "@/lib/api";
import { useCurrentWorkspace } from "@/lib/use-workspace";
import {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Check,
  X,
  Clock,
  Edit3,
  Keyboard,
  CheckCircle2,
  XCircle,
  Clock as ClockIcon,
  Loader2,
  Mail,
  Globe,
  FileText,
  Music,
  MessageSquare,
  Rocket,
  Send,
} from "lucide-react";

// ═══ TYPES ═══

type SortOption = "newest" | "oldest" | "priority";

interface ApprovalItem {
  _id: string;
  _creationTime: number;
  workspaceId: string;
  draftId: string;
  podName: string;
  platform: string;
  status: string;
  verdict?: string;
  feedbackCategory?: string;
  feedbackText?: string;
  editedContent?: string;
  qualityMetrics?: {
    brandScore?: number;
    complianceScore?: number;
    readabilityScore?: number;
    overallScore?: number;
  };
  createdAt: number;
  resolvedAt?: number;
  reviewer?: string;
}

// Priority is derived from quality metrics — lower overall score = higher priority
function getPriority(item: ApprovalItem): "high" | "medium" | "low" {
  const score = item.qualityMetrics?.overallScore;
  if (score === undefined) return "medium";
  if (score < 60) return "high";
  if (score < 80) return "medium";
  return "low";
}

const PRIORITY_CONFIG = {
  high: { label: "High", className: "text-red-600 bg-red-50 dark:bg-red-950/20 dark:text-red-400 border border-red-100 dark:border-red-900/30" },
  medium: { label: "Medium", className: "text-amber-600 bg-amber-50 dark:bg-amber-950/20 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30" },
  low: { label: "Low", className: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30" },
} as const;

function PlatformIcon({ platform, className }: { platform: string; className?: string }) {
  const iconClass = cn("h-4 w-4 shrink-0", className);
  switch (platform.toLowerCase()) {
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={iconClass}>
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect x="2" y="9" width="4" height="12" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      );
    case "x":
    case "twitter":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={iconClass}>
          <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
        </svg>
      );
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={iconClass}>
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={iconClass}>
          <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
          <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={iconClass}>
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      );
    case "email":
    case "newsletter":
      return <Mail className={iconClass} />;
    case "telegram":
      return <Send className={iconClass} />;
    case "substack":
    case "medium":
    case "blog":
      return <FileText className={iconClass} />;
    case "tiktok":
      return <Music className={iconClass} />;
    case "reddit":
    case "quora":
      return <MessageSquare className={iconClass} />;
    case "producthunt":
      return <Rocket className={iconClass} />;
    default:
      return <Globe className={iconClass} />;
  }
}

function formatTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatDuration(ms: number): string {
  if (ms === 0) return "N/A";
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  return `${minutes}m`;
}

// ═══ MAIN COMPONENT ═══

export default function InboxPage() {
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();

  // Query data
  const pending = useQuery(
    api.approval.queries.getPending,
    workspaceId ? { workspaceId } : "skip",
  );
  const stats = useQuery(
    api.approval.queries.getApprovalStats,
    workspaceId ? { workspaceId } : "skip",
  );

  // Mutations
  const approveMutation = useMutation(api.approval.queries.approve);
  const rejectMutation = useMutation(api.approval.queries.reject);
  const rescheduleMutation = useMutation(api.approval.queries.reschedule);
  const batchApproveMutation = useMutation(api.approval.queries.batchApprove);
  const batchRejectMutation = useMutation(api.approval.queries.batchReject);
  const batchRescheduleMutation = useMutation(api.approval.queries.batchReschedule);

  // Local state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showMobileDetail, setShowMobileDetail] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rescheduleDialogOpen, setRescheduleDialogOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTargetId, setRescheduleTargetId] = useState<string | null>(null);
  const [batchRejectDialogOpen, setBatchRejectDialogOpen] = useState(false);
  const [batchRejectReason, setBatchRejectReason] = useState("");
  const [batchRescheduleDialogOpen, setBatchRescheduleDialogOpen] = useState(false);
  const [batchRescheduleDate, setBatchRescheduleDate] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // sidebarRef removed — was unused

  // Computed: sort & filter pending items
  const sortedItems = useMemo(() => {
    if (!pending) return [];
    const items = [...pending] as ApprovalItem[];
    switch (sortBy) {
      case "newest":
        return items.sort((a, b) => b.createdAt - a.createdAt);
      case "oldest":
        return items.sort((a, b) => a.createdAt - b.createdAt);
      case "priority": {
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return items.sort(
          (a, b) => priorityOrder[getPriority(a)] - priorityOrder[getPriority(b)],
        );
      }
      default:
        return items;
    }
  }, [pending, sortBy]);

  const selectedItem = useMemo(
    () => sortedItems.find((item) => item._id === selectedId) ?? null,
    [sortedItems, selectedId],
  );

  const pendingCount = sortedItems.length;

  // Actions
  const handleApprove = useCallback(
    async (queueId: string) => {
      if (!workspaceId) return;
      setIsProcessing(true);
      try {
        await approveMutation({ workspaceId: workspaceId!, queueId: queueId, feedbackText: undefined });
        // Move to next item
        const idx = sortedItems.findIndex((i) => i._id === queueId);
        if (idx < sortedItems.length - 1) {
          setSelectedId(sortedItems[idx + 1]._id);
        } else if (idx > 0) {
          setSelectedId(sortedItems[idx - 1]._id);
        } else {
          setSelectedId(null);
        }
      } catch (err) {
        setErrorToast("Approve failed: " + (err instanceof Error ? err.message : "Unknown error"));
        if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = setTimeout(() => setErrorToast(null), 4000);
      } finally {
        setIsProcessing(false);
      }
    },
    [approveMutation, workspaceId, sortedItems],
  );

  const handleReject = useCallback(
    async (queueId: string, reason: string) => {
      if (!workspaceId) return;
      setIsProcessing(true);
      try {
        await rejectMutation({
          workspaceId: workspaceId!,
          queueId: queueId,
          feedbackText: reason || undefined,
        });
        const idx = sortedItems.findIndex((i) => i._id === queueId);
        if (idx < sortedItems.length - 1) {
          setSelectedId(sortedItems[idx + 1]._id);
        } else if (idx > 0) {
          setSelectedId(sortedItems[idx - 1]._id);
        } else {
          setSelectedId(null);
        }
      } catch (err) {
        setErrorToast("Reject failed: " + (err instanceof Error ? err.message : "Unknown error"));
        if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = setTimeout(() => setErrorToast(null), 4000);
      } finally {
        setIsProcessing(false);
        setRejectDialogOpen(false);
        setRejectReason("");
        setRejectTargetId(null);
      }
    },
    [rejectMutation, workspaceId, sortedItems],
  );

  const handleReschedule = useCallback(
    async (queueId: string, scheduledAt: number) => {
      if (!workspaceId) return;
      setIsProcessing(true);
      try {
        await rescheduleMutation({
          workspaceId: workspaceId!,
          queueId: queueId,
          scheduledAt,
        });
        const idx = sortedItems.findIndex((i) => i._id === queueId);
        if (idx < sortedItems.length - 1) {
          setSelectedId(sortedItems[idx + 1]._id);
        } else if (idx > 0) {
          setSelectedId(sortedItems[idx - 1]._id);
        } else {
          setSelectedId(null);
        }
      } catch (err) {
        setErrorToast("Reschedule failed: " + (err instanceof Error ? err.message : "Unknown error"));
        if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = setTimeout(() => setErrorToast(null), 4000);
      } finally {
        setIsProcessing(false);
        setRescheduleDialogOpen(false);
        setRescheduleDate("");
        setRescheduleTargetId(null);
      }
    },
    [rescheduleMutation, workspaceId, sortedItems],
  );

  const handleBatchApprove = useCallback(async () => {
    if (!workspaceId || selectedIds.size === 0) return;
    setIsProcessing(true);
    try {
      await batchApproveMutation({
        workspaceId: workspaceId!,
        queueIds: Array.from(selectedIds),
        feedbackText: undefined,
      });
      setSelectedIds(new Set());
      setSelectedId(null);
    } catch (err) {
      console.error("Batch approve failed:", err);
    } finally {
      setIsProcessing(false);
    }
  }, [batchApproveMutation, workspaceId, selectedIds]);

  const handleBatchReject = useCallback(
    async (reason: string) => {
      if (!workspaceId || selectedIds.size === 0) return;
      setIsProcessing(true);
      try {
        await batchRejectMutation({
          workspaceId: workspaceId!,
          queueIds: Array.from(selectedIds),
          feedbackText: reason || undefined,
        });
        setSelectedIds(new Set());
        setSelectedId(null);
      } catch (err) {
        console.error("Batch reject failed:", err);
      } finally {
        setIsProcessing(false);
        setBatchRejectDialogOpen(false);
        setBatchRejectReason("");
      }
    },
    [batchRejectMutation, workspaceId, selectedIds],
  );

  const handleBatchReschedule = useCallback(
    async (scheduledAt: number) => {
      if (!workspaceId || selectedIds.size === 0) return;
      setIsProcessing(true);
      try {
        await batchRescheduleMutation({
          workspaceId: workspaceId!,
          queueIds: Array.from(selectedIds),
          scheduledAt,
        });
        setSelectedIds(new Set());
        setSelectedId(null);
      } catch (err) {
        console.error("Batch reschedule failed:", err);
      } finally {
        setIsProcessing(false);
        setBatchRescheduleDialogOpen(false);
        setBatchRescheduleDate("");
      }
    },
    [batchRescheduleMutation, workspaceId, selectedIds],
  );

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelectedIds(new Set(sortedItems.map((i) => i._id)));
  }, [sortedItems]);

  const deselectAll = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  // Keyboard shortcuts — useRef for stable listener
  const stateRef = useRef({
    selectedId,
    sortedItems,
    rejectDialogOpen,
    rescheduleDialogOpen,
    showKeyboardHelp,
    showMobileDetail,
  });
  useEffect(() => {
    stateRef.current = { selectedId, sortedItems, rejectDialogOpen, rescheduleDialogOpen, showKeyboardHelp, showMobileDetail };
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const s = stateRef.current;
      // Don't capture when typing in inputs or interactive elements
      const target = e.target as HTMLElement;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (target?.isContentEditable) return;
      if (target?.getAttribute("role") === "checkbox") return;

      switch (e.key) {
        case "j": {
          const idx = s.selectedId
            ? s.sortedItems.findIndex((i: ApprovalItem) => i._id === s.selectedId)
            : -1;
          if (idx < s.sortedItems.length - 1) {
            setSelectedId(s.sortedItems[idx + 1]._id);
            setShowMobileDetail(true);
          } else if (s.sortedItems.length > 0) {
            setSelectedId(s.sortedItems[0]._id);
            setShowMobileDetail(true);
          }
          break;
        }
        case "k": {
          const idx = s.selectedId
            ? s.sortedItems.findIndex((i: ApprovalItem) => i._id === s.selectedId)
            : s.sortedItems.length;
          if (idx > 0) {
            setSelectedId(s.sortedItems[idx - 1]._id);
            setShowMobileDetail(true);
          }
          break;
        }
        case "a":
          if (s.selectedId) handleApprove(s.selectedId);
          break;
        case "r":
          if (s.selectedId) {
            setRejectTargetId(s.selectedId);
            setRejectDialogOpen(true);
          }
          break;
        case "Escape":
          if (s.rejectDialogOpen || s.rescheduleDialogOpen || s.showKeyboardHelp || s.showMobileDetail) {
            setRejectDialogOpen(false);
            setRescheduleDialogOpen(false);
            setShowKeyboardHelp(false);
            setRejectReason("");
            setRejectTargetId(null);
            setRescheduleTargetId(null);
            setShowMobileDetail(false);
          } else {
            setSelectedId(null);
          }
          break;
        case "?":
          setShowKeyboardHelp((prev) => !prev);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // ═══ LOADING STATE ═══

  if (isWorkspaceLoading || pending === undefined) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 w-full max-w-md">
          <div className="h-6 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="h-24 w-full animate-pulse rounded bg-muted mt-2" />
          <div className="h-24 w-full animate-pulse rounded bg-muted" />
          <div className="h-24 w-full animate-pulse rounded bg-muted" />
        </div>
      </div>
    );
  }

  // ═══ EMPTY STATE ═══

  if (sortedItems.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 gap-4">
        <div className="size-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center">
          <CheckCircle2 className="size-8 text-emerald-600 dark:text-emerald-400" />
        </div>
        <div className="text-center">
          <h2 className="text-lg font-semibold">All caught up</h2>
          <p className="text-sm text-muted-foreground mt-1">
            No pending approvals. When pods create content requiring review, it will appear here.
          </p>
        </div>
        {/* Keyboard hint */}
        <button
          onClick={() => setShowKeyboardHelp(true)}
          className="fixed bottom-4 right-4 flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-muted-foreground shadow-sm hover:bg-muted transition-colors"
        >
          <Keyboard className="size-3.5" />
          <span>Shortcuts</span>
        </button>
        <KeyboardHelpOverlay open={showKeyboardHelp} onClose={() => setShowKeyboardHelp(false)} />
      </div>
    );
  }

  // ═══ MAIN LAYOUT ═══
  return (
    <div className="flex h-full flex-col">
      {/* Stats Header */}
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight">Approval Queue</h1>
            <Badge variant="destructive" className="tabular-nums">
              {pendingCount} pending
            </Badge>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5 text-emerald-500" />
              <span>{stats?.approvedToday ?? 0} approved today</span>
            </div>
            <div className="flex items-center gap-1.5">
              <XCircle className="size-3.5 text-red-500" />
              <span>{stats?.rejectedToday ?? 0} rejected today</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ClockIcon className="size-3.5 text-blue-500" />
              <span>Avg review: {formatDuration(stats?.avgReviewTimeMs ?? 0)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Two-panel layout */}
      <div className="flex flex-1 overflow-hidden flex-col md:flex-row">
        {/* Left sidebar — queue list */}
        <div
          className={`w-full md:w-[380px] md:min-w-[380px] border-r border-border flex flex-col overflow-hidden ${showMobileDetail && selectedItem ? 'hidden md:flex' : 'flex'}`}
        >
          {/* Sort + Select controls */}
          <div className="flex items-center justify-between border-b border-border px-3 py-2 gap-2">
            <div className="flex items-center gap-2">
              <select
                aria-label="Sort approval queue"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-7 rounded-md border border-input bg-transparent px-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring/50"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="priority">By priority</option>
              </select>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={selectAll}
                className="text-xs text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded transition-colors"
              >
                Select all
              </button>
              <span className="text-xs text-muted-foreground/40">|</span>
              <button
                onClick={deselectAll}
                className="text-xs text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded transition-colors"
              >
                Deselect
              </button>
            </div>
          </div>

          {/* Queue items */}
          <div className="flex-1 overflow-y-auto">
            {sortedItems.map((item) => {
              const priority = getPriority(item);
              const prioConfig = PRIORITY_CONFIG[priority];
              const isSelected = item._id === selectedId;
              const isChecked = selectedIds.has(item._id);

              return (
                <div
                  key={item._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setSelectedId(item._id);
                    setShowMobileDetail(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(item._id);
                      setShowMobileDetail(true);
                    }
                  }}
                  className={`w-full text-left px-3 py-2.5 border-b border-border/50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isSelected
                      ? "bg-primary/5 border-l-2 border-l-primary"
                      : "hover:bg-muted/50 border-l-2 border-l-transparent"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {/* Checkbox */}
                    <div
                      role="checkbox"
                      aria-label={`Select ${item.podName} draft`}
                      aria-checked={isChecked}
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelect(item._id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === " " || e.key === "Enter") {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleSelect(item._id);
                        }
                      }}
                      className={`mt-0.5 size-4 rounded border flex-shrink-0 flex items-center justify-center transition-colors cursor-pointer ${
                        isChecked
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-muted-foreground/30 hover:border-muted-foreground"
                      }`}
                    >
                      {isChecked && <Check className="size-3" />}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <PlatformIcon platform={item.platform} className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-xs font-medium truncate">{item.podName}</span>
                        <span className={`text-[10px] inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-medium ${prioConfig.className}`}>
                          <span className={`h-1 w-1 rounded-full ${priority === "high" ? "bg-red-500" : priority === "medium" ? "bg-amber-500" : "bg-emerald-500"}`} />
                          {prioConfig.label}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {item.feedbackText
                          ? item.feedbackText.substring(0, 80)
                          : `Draft ${item.draftId.substring(0, 12)}...`}
                      </p>
                      <span className="text-[10px] text-muted-foreground/60 mt-0.5 block">
                        {formatTimeAgo(item.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right panel — detail view */}
        <div className={`flex-1 overflow-y-auto ${!showMobileDetail || !selectedItem ? 'hidden md:block' : 'block'}`}>
          {selectedItem ? (
            <div className="p-6 space-y-6 max-w-3xl">
              <div className="flex items-center gap-2 md:hidden mb-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowMobileDetail(false)}
                  className="gap-1"
                >
                  ← Back
                </Button>
              </div>
              <DetailView
                item={selectedItem}
                onApprove={() => handleApprove(selectedItem._id)}
                onReject={() => {
                  setRejectTargetId(selectedItem._id);
                  setRejectDialogOpen(true);
                }}
                onReschedule={() => {
                  setRescheduleTargetId(selectedItem._id);
                  setRescheduleDialogOpen(true);
                }}
                isProcessing={isProcessing}
              />
            </div>
          ) : (
            <div className="flex h-full items-center justify-center">
              <div className="text-center">
                <p className="text-muted-foreground text-sm">Select an item to review</p>
                <p className="text-muted-foreground/50 text-xs mt-1">Use ↑/↓ or j/k keys to navigate</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Batch action bar */}
      {selectedIds.size > 0 && (
        <div className="border-t border-border bg-muted/30 px-4 py-2.5 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {selectedIds.size} item{selectedIds.size > 1 ? "s" : ""} selected
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="default"
              onClick={handleBatchApprove}
              disabled={isProcessing}
              className="gap-1.5"
            >
              <Check className="size-3.5" />
              Approve {selectedIds.size}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => setBatchRejectDialogOpen(true)}
              disabled={isProcessing}
              className="gap-1.5"
            >
              <X className="size-3.5" />
              Reject {selectedIds.size}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setBatchRescheduleDialogOpen(true)}
              disabled={isProcessing}
              className="gap-1.5"
            >
              <Clock className="size-3.5" />
              Reschedule {selectedIds.size}
            </Button>
          </div>
        </div>
      )}

      {/* Keyboard shortcut hint */}
      <button
        onClick={() => setShowKeyboardHelp(true)}
        className="fixed bottom-4 right-4 z-30 flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs text-muted-foreground shadow-sm hover:bg-muted transition-colors"
      >
        <Keyboard className="size-3.5" />
        <span>?</span>
      </button>

      {/* Dialogs */}
      <RejectDialog
        open={rejectDialogOpen}
        onClose={() => {
          setRejectDialogOpen(false);
          setRejectReason("");
          setRejectTargetId(null);
        }}
        onConfirm={(reason) => {
          if (rejectTargetId) handleReject(rejectTargetId, reason);
        }}
        reason={rejectReason}
        onReasonChange={setRejectReason}
        isProcessing={isProcessing}
      />

      <RescheduleDialog
        open={rescheduleDialogOpen}
        onClose={() => {
          setRescheduleDialogOpen(false);
          setRescheduleDate("");
          setRescheduleTargetId(null);
        }}
        onConfirm={(date) => {
          if (rescheduleTargetId) handleReschedule(rescheduleTargetId, date);
        }}
        date={rescheduleDate}
        onDateChange={setRescheduleDate}
        isProcessing={isProcessing}
      />

      <BatchRejectDialog
        open={batchRejectDialogOpen}
        onClose={() => {
          setBatchRejectDialogOpen(false);
          setBatchRejectReason("");
        }}
        onConfirm={(reason) => handleBatchReject(reason)}
        reason={batchRejectReason}
        onReasonChange={setBatchRejectReason}
        count={selectedIds.size}
        isProcessing={isProcessing}
      />

      <BatchRescheduleDialog
        open={batchRescheduleDialogOpen}
        onClose={() => {
          setBatchRescheduleDialogOpen(false);
          setBatchRescheduleDate("");
        }}
        onConfirm={(date) => handleBatchReschedule(date)}
        date={batchRescheduleDate}
        onDateChange={setBatchRescheduleDate}
        count={selectedIds.size}
        isProcessing={isProcessing}
      />

      <KeyboardHelpOverlay open={showKeyboardHelp} onClose={() => setShowKeyboardHelp(false)} />

      {/* Error Toast */}
      {errorToast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive shadow-lg">
            {errorToast}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══ DETAIL VIEW COMPONENT ═══

function DetailView({
  item,
  onApprove,
  onReject,
  onReschedule,
  isProcessing,
}: {
  item: ApprovalItem;
  onApprove: () => void;
  onReject: () => void;
  onReschedule: () => void;
  isProcessing: boolean;
}) {
  const priority = getPriority(item);
  const prioConfig = PRIORITY_CONFIG[priority];

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <PlatformIcon platform={item.platform} className="h-5 w-5 text-muted-foreground" />
            <h2 className="text-lg font-semibold">{item.podName}</h2>
            <span className={`text-xs inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${prioConfig.className}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${priority === "high" ? "bg-red-500" : priority === "medium" ? "bg-amber-500" : "bg-emerald-500"}`} />
              {prioConfig.label}
            </span>
          </div>
          <div className="text-sm text-muted-foreground">
            {item.platform} · Created {formatTimeAgo(item.createdAt)}
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="default"
            onClick={onApprove}
            disabled={isProcessing}
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Check className="size-4" />
            Approve
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={onReject}
            disabled={isProcessing}
            className="gap-1.5"
          >
            <X className="size-4" />
            Reject
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onReschedule}
            disabled={isProcessing}
            className="gap-1.5"
          >
            <Clock className="size-4" />
            Reschedule
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={true}
            className="gap-1.5 opacity-50"
            title="Coming soon"
          >
            <Edit3 className="size-4" />
            Request Edit
          </Button>
        </div>
      </div>

      {/* Quality scores */}
      {item.qualityMetrics && (
        <Card size="sm">
          <CardHeader>
            <CardTitle className="text-sm">Quality Scores</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {item.qualityMetrics.overallScore !== undefined && (
                <ScoreBar label="Overall" score={item.qualityMetrics.overallScore} />
              )}
              {item.qualityMetrics.complianceScore !== undefined && (
                <ScoreBar label="Compliance" score={item.qualityMetrics.complianceScore} />
              )}
              {item.qualityMetrics.brandScore !== undefined && (
                <ScoreBar label="Brand" score={item.qualityMetrics.brandScore} />
              )}
              {item.qualityMetrics.readabilityScore !== undefined && (
                <ScoreBar label="Readability" score={item.qualityMetrics.readabilityScore} />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Metadata */}
      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm">Metadata</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Platform</dt>
              <dd className="font-medium">{item.platform}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Pod</dt>
              <dd className="font-medium">{item.podName}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Created</dt>
              <dd className="font-medium">{new Date(item.createdAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Draft ID</dt>
              <dd className="font-mono text-xs">{item.draftId}</dd>
            </div>
            {item.feedbackText && (
              <div className="col-span-2">
                <dt className="text-muted-foreground">Feedback</dt>
                <dd className="font-medium">{item.feedbackText}</dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>

      {/* Content preview placeholder — actual content fetched separately */}
      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm">Content</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm whitespace-pre-wrap leading-relaxed">
            {item.feedbackText ?? "Content preview will be available when draft data is linked."}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ═══ SCORE BAR COMPONENT ═══

function ScoreBar({ label, score }: { label: string; score: number }) {
  const percentage = Math.min(100, Math.max(0, score));
  const color =
    percentage >= 80
      ? "bg-emerald-500"
      : percentage >= 60
        ? "bg-amber-500"
        : "bg-red-500";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{score}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

// ═══ DIALOG COMPONENTS ═══

function RejectDialog({
  open,
  onClose,
  onConfirm,
  reason,
  onReasonChange,
  isProcessing,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  reason: string;
  onReasonChange: (val: string) => void;
  isProcessing: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reject Content</DialogTitle>
          <DialogDescription>
            Please provide a reason for rejecting this content. This feedback will be sent back to the content pod.
          </DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <textarea
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder="Rejection reason (required)..."
            className="w-full min-h-[100px] rounded-lg border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 resize-y"
            autoFocus
          />
        </div>
        <DialogFooter showCloseButton>
          <Button variant="outline" onClick={onClose} disabled={isProcessing}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => onConfirm(reason)}
            disabled={!reason.trim() || isProcessing}
          >
            {isProcessing ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <X className="size-4 mr-1.5" />}
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RescheduleDialog({
  open,
  onClose,
  onConfirm,
  date,
  onDateChange,
  isProcessing,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (timestamp: number) => void;
  date: string;
  onDateChange: (val: string) => void;
  isProcessing: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reschedule Content</DialogTitle>
          <DialogDescription>
            Choose a new date and time for this content to be published.
          </DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <Input
            type="datetime-local"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            min={new Date().toISOString().slice(0, 16)}
          />
        </div>
        <DialogFooter showCloseButton>
          <Button variant="outline" onClick={onClose} disabled={isProcessing}>
            Cancel
          </Button>
          <Button
            variant="default"
            onClick={() => onConfirm(new Date(date).getTime())}
            disabled={!date || isProcessing}
          >
            {isProcessing ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <Clock className="size-4 mr-1.5" />}
            Reschedule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BatchRejectDialog({
  open,
  onClose,
  onConfirm,
  reason,
  onReasonChange,
  count,
  isProcessing,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  reason: string;
  onReasonChange: (val: string) => void;
  count: number;
  isProcessing: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reject {count} Items</DialogTitle>
          <DialogDescription>
            Provide a shared rejection reason for all {count} selected items.
          </DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <textarea
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder="Shared rejection reason (required)..."
            className="w-full min-h-[100px] rounded-lg border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 resize-y"
            autoFocus
          />
        </div>
        <DialogFooter showCloseButton>
          <Button variant="outline" onClick={onClose} disabled={isProcessing}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => onConfirm(reason)}
            disabled={!reason.trim() || isProcessing}
          >
            {isProcessing ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <X className="size-4 mr-1.5" />}
            Reject {count} Items
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BatchRescheduleDialog({
  open,
  onClose,
  onConfirm,
  date,
  onDateChange,
  count,
  isProcessing,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (timestamp: number) => void;
  date: string;
  onDateChange: (val: string) => void;
  count: number;
  isProcessing: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reschedule {count} Items</DialogTitle>
          <DialogDescription>
            Choose a shared date and time for all {count} selected items.
          </DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <Input
            type="datetime-local"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            min={new Date().toISOString().slice(0, 16)}
          />
        </div>
        <DialogFooter showCloseButton>
          <Button variant="outline" onClick={onClose} disabled={isProcessing}>
            Cancel
          </Button>
          <Button
            variant="default"
            onClick={() => onConfirm(new Date(date).getTime())}
            disabled={!date || isProcessing}
          >
            {isProcessing ? <Loader2 className="size-4 animate-spin mr-1.5" /> : <Clock className="size-4 mr-1.5" />}
            Reschedule {count} Items
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══ KEYBOARD HELP OVERLAY ═══

function KeyboardHelpOverlay({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
          <DialogDescription>
            Navigate and action your approval queue faster.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          {[
            { key: "j", desc: "Next item in queue" },
            { key: "k", desc: "Previous item in queue" },
            { key: "a", desc: "Approve selected item" },
            { key: "r", desc: "Reject selected item (opens reason dialog)" },
            { key: "Escape", desc: "Close panel / cancel action" },
            { key: "?", desc: "Toggle this help overlay" },
          ].map(({ key, desc }) => (
            <div key={key} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{desc}</span>
              <kbd className="rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-mono">
                {key}
              </kbd>
            </div>
          ))}
        </div>
        <DialogFooter showCloseButton>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}