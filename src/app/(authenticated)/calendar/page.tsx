"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/lib/api";
import { useCurrentWorkspace } from "@/lib/use-workspace";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { X, CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CalendarItem, DraftDoc, ScheduledPostDoc } from "@/lib/types";

// ─── Types ──────────────────────────────────────────────────

type PlatformKey = "all" | "x" | "linkedin" | "instagram" | "facebook" | "email" | "telegram";
type ViewMode = "month" | "week";

// ─── Platform & Status Config ───────────────────────────────

const PLATFORM_CONFIG: Record<string, { label: string; color: string; bgColor: string; dotColor: string }> = {
  x: { label: "X/Twitter", color: "text-sky-400", bgColor: "bg-sky-500/15", dotColor: "bg-sky-400" },
  linkedin: { label: "LinkedIn", color: "text-blue-400", bgColor: "bg-blue-500/15", dotColor: "bg-blue-400" },
  instagram: { label: "Instagram", color: "text-pink-400", bgColor: "bg-pink-500/15", dotColor: "bg-pink-400" },
  facebook: { label: "Facebook", color: "text-blue-400", bgColor: "bg-blue-500/15", dotColor: "bg-blue-400" },
  email: { label: "Email", color: "text-emerald-400", bgColor: "bg-emerald-500/15", dotColor: "bg-emerald-400" },
  telegram: { label: "Telegram", color: "text-cyan-400", bgColor: "bg-cyan-500/15", dotColor: "bg-cyan-400" },
  youtube: { label: "YouTube", color: "text-red-400", bgColor: "bg-red-500/15", dotColor: "bg-red-400" },
  blog: { label: "Blog", color: "text-amber-400", bgColor: "bg-amber-500/15", dotColor: "bg-amber-400" },
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string }> = {
  draft: { label: "Draft", color: "text-zinc-400", bgColor: "bg-zinc-500/15" },
  pending_review: { label: "Pending Review", color: "text-yellow-400", bgColor: "bg-yellow-500/15" },
  approved: { label: "Approved", color: "text-emerald-400", bgColor: "bg-emerald-500/15" },
  scheduled: { label: "Scheduled", color: "text-blue-400", bgColor: "bg-blue-500/15" },
  published: { label: "Published", color: "text-green-400", bgColor: "bg-green-500/15" },
  rejected: { label: "Rejected", color: "text-red-400", bgColor: "bg-red-500/15" },
  revision_needed: { label: "Revision Needed", color: "text-orange-400", bgColor: "bg-orange-500/15" },
  failed: { label: "Failed", color: "text-red-400", bgColor: "bg-red-500/15" },
  cancelled: { label: "Cancelled", color: "text-zinc-500", bgColor: "bg-zinc-500/15" },
};

const PLATFORM_FILTERS: { key: PlatformKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "x", label: "X" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "email", label: "Email" },
  { key: "telegram", label: "Telegram" },
];

function getPlatformConfig(platform: string) {
  return PLATFORM_CONFIG[platform] ?? { label: platform, color: "text-zinc-400", bgColor: "bg-zinc-500/15", dotColor: "bg-zinc-400" };
}

function getStatusConfig(status: string) {
  return STATUS_CONFIG[status] ?? { label: status, color: "text-zinc-400", bgColor: "bg-zinc-500/15" };
}

// ─── Date Utilities ─────────────────────────────────────────

const DAYS_OF_WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6);

function getCalendarDays(year: number, month: number): Date[] {
  const firstDay = new Date(year, month, 1);
  const startDow = firstDay.getDay();
  const mondayStart = (startDow + 6) % 7;
  const days: Date[] = [];
  for (let i = mondayStart - 1; i >= 0; i--) {
    days.push(new Date(year, month, -i));
  }
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(new Date(year, month, d));
  }
  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    days.push(new Date(year, month + 1, i));
  }
  return days;
}

function getWeekDays(baseDate: Date): Date[] {
  const d = new Date(baseDate);
  const dow = d.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(d);
  monday.setDate(monday.getDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    return day;
  });
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatTimeHour(ts: number): number {
  return new Date(ts).getHours();
}

// ─── Toast ──────────────────────────────────────────────────

function Toast({ message, visible, type }: { message: string; visible: boolean; type: "success" | "error" }) {
  if (!visible) return null;
  const isError = type === "error";
  return (
    <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className={cn(
        "rounded-lg border px-4 py-3 text-sm shadow-lg backdrop-blur-sm",
        isError
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-emerald-500/30 bg-emerald-950/90 text-emerald-300",
      )}>
        {message}
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────

export default function CalendarPage() {
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();
const drafts = useQuery(
    api.content.queries.getDrafts,
    workspaceId ? { workspaceId } : "skip",
  );
  const scheduled = useQuery(
    api.distribution.queries.getScheduledPosts,
    workspaceId ? { workspaceId } : "skip",
  );

  const rescheduleMutation = useMutation(api.distribution.queries.reschedulePost);

  // Google Calendar integration
  const calendarIntegration = useQuery(
    api.calendar.queries.getCalendarIntegration,
    workspaceId ? { workspaceId } : "skip",
  );
  const getGoogleAuthUrl = useMutation(api.calendar.actions.getGoogleAuthUrl);
  const disconnectCalendar = useMutation(api.calendar.queries.disconnectCalendar);
  const syncCalendarNow = useMutation(api.calendar.actions.syncCalendarNow);

  // Calendar state
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [platformFilter, setPlatformFilter] = useState<PlatformKey>("all");
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [selectedPost, setSelectedPost] = useState<CalendarItem | null>(null);
  const [showMoreContent, setShowMoreContent] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [toastVisible, setToastVisible] = useState(false);
  const [draggedPost, setDraggedPost] = useState<ScheduledPostDoc | null>(null);
  const [isConnectingCalendar, setIsConnectingCalendar] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const popupIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();

  const navigateMonth = useCallback((direction: number) => {
    setCurrentDate((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() + direction);
      return d;
    });
    setSelectedDay(null);
  }, []);

  const navigateWeek = useCallback((direction: number) => {
    setCurrentDate((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + direction * 7);
      return d;
    });
  }, []);

  const goToToday = useCallback(() => {
    setCurrentDate(new Date());
    setSelectedDay(new Date());
  }, []);

  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error" = "success") => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => setToastVisible(false), 3000);
  }, []);

  // Google Calendar OAuth popup handler
  const handleConnectGoogleCalendar = useCallback(async () => {
    if (!workspaceId) return;
    setIsConnectingCalendar(true);
    // Open popup immediately (before async) to avoid browser blocking
    const popup = window.open("about:blank", "google-calendar-auth", "width=500,height=600");
    try {
      const { url } = await getGoogleAuthUrl({ workspaceId });
      if (popup) {
        popup.location.href = url;
      }
      
      // Listen for the popup to close (the callback page closes itself)
      popupIntervalRef.current = setInterval(() => {
        if (popup?.closed) {
          if (popupIntervalRef.current !== null) {
            clearInterval(popupIntervalRef.current);
            popupIntervalRef.current = null;
          }
          setIsConnectingCalendar(false);
        }
      }, 500);
    } catch {
      if (popup) popup.close();
      showToast("Failed to connect Google Calendar", "error");
      setIsConnectingCalendar(false);
    }
  }, [workspaceId, getGoogleAuthUrl, showToast]);

  // Clean up popup interval and toast timeout on unmount
  useEffect(() => {
    return () => {
      if (popupIntervalRef.current !== null) {
        clearInterval(popupIntervalRef.current);
        popupIntervalRef.current = null;
      }
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const handleSyncCalendar = useCallback(async () => {
    if (!workspaceId) return;
    setIsSyncing(true);
    try {
      const result = await syncCalendarNow({ workspaceId });
      if (result.errors && result.errors.length > 0) {
        showToast(`Synced with ${result.created} events, ${result.errors.length} errors`);
      } else {
        showToast(`Synced! ${result.created} events created, ${result.deleted} removed`);
      }
    } catch {
      showToast("Failed to sync with Google Calendar");
    } finally {
      setIsSyncing(false);
    }
  }, [workspaceId, syncCalendarNow, showToast]);

  const handleDisconnectCalendar = useCallback(async () => {
    if (!workspaceId) return;
    try {
      await disconnectCalendar({ workspaceId });
      showToast("Google Calendar disconnected");
    } catch {
      showToast("Failed to disconnect Google Calendar");
    }
  }, [workspaceId, disconnectCalendar, showToast]);

  // Calendar items: merge drafts + scheduled posts
  const calendarItems = useMemo(() => {
    if (!drafts || !scheduled) return [];

    const items: CalendarItem[] = [];

    for (const draft of drafts) {
      const ts = draft.updatedAt ?? draft.createdAt;
      items.push({
        id: draft._id as string,
        type: "draft",
        platform: draft.platform,
        date: new Date(ts),
        timestamp: ts,
        status: draft.status,
        data: draft,
      });
    }

    for (const post of scheduled) {
      const draftData = (drafts as DraftDoc[]).find((d) => d._id === post.draftId);
      items.push({
        id: post._id as string,
        type: "scheduled",
        platform: post.platform,
        date: new Date(post.scheduledAt),
        timestamp: post.scheduledAt,
        status: post.status,
        data: post,
        draftData,
      });
    }

    return items;
  }, [drafts, scheduled]);

  const filteredItems = useMemo(() => {
    if (platformFilter === "all") return calendarItems;
    return calendarItems.filter((item) => item.platform === platformFilter);
  }, [calendarItems, platformFilter]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, typeof filteredItems>();
    for (const item of filteredItems) {
      const key = dateKey(item.date);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(item);
    }
    return map;
  }, [filteredItems]);

  const platformCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of calendarItems) {
      counts[item.platform] = (counts[item.platform] ?? 0) + 1;
    }
    return counts;
  }, [calendarItems]);

  const stats = useMemo(() => {
    const monthItems = calendarItems.filter(
      (item) => item.date.getFullYear() === currentYear && item.date.getMonth() === currentMonth,
    );
    const byPlatform: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    for (const item of monthItems) {
      byPlatform[item.platform] = (byPlatform[item.platform] ?? 0) + 1;
      byStatus[item.status] = (byStatus[item.status] ?? 0) + 1;
    }
    return { total: monthItems.length, byPlatform, byStatus };
  }, [calendarItems, currentYear, currentMonth]);

  // Drag-and-drop
  const handleDragStart = useCallback((post: ScheduledPostDoc) => {
    setDraggedPost(post);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    async (targetDate: Date, hour?: number) => {
      if (!draggedPost || !workspaceId) return;

      const newDate = new Date(targetDate);
      if (hour !== undefined) {
        newDate.setHours(hour, 0, 0, 0);
      } else {
        const origHours = new Date(draggedPost.scheduledAt).getHours();
        const origMinutes = new Date(draggedPost.scheduledAt).getMinutes();
        newDate.setHours(origHours, origMinutes, 0, 0);
      }

      try {
        await rescheduleMutation({
          workspaceId,
          postId: draggedPost._id,
          newScheduledAt: newDate.getTime(),
        });
        showToast("Post rescheduled successfully");
      } catch {
        showToast("Failed to reschedule post");
      }

      setDraggedPost(null);
    },
    [draggedPost, workspaceId, rescheduleMutation, showToast],
  );

  // ─── Helpers ─────────────────────────────────────────────

  function renderPlatformDot(platform: string) {
    const cfg = getPlatformConfig(platform);
    return <span className={cn("inline-block h-2 w-2 rounded-full shrink-0", cfg.dotColor)} />;
  }

  const renderPlatformBadge = useCallback((platform: string) => {
    const cfg = getPlatformConfig(platform);
    return (
      <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium", cfg.bgColor, cfg.color)}>
        {cfg.label}
      </span>
    );
  }, []);

  const renderStatusBadge = useCallback((status: string) => {
    const cfg = getStatusConfig(status);
    return (
      <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium", cfg.bgColor, cfg.color)}>
        {cfg.label}
      </span>
    );
  }, []);

  // ─── Month View ───────────────────────────────────────────

  const monthView = useMemo(() => {
    const days = getCalendarDays(currentYear, currentMonth);
    const today = new Date();

    return (
      <div className="flex gap-4">
        <div className="flex-1 min-w-0">
          <div className="grid grid-cols-7 gap-px rounded-xl border border-border bg-border overflow-hidden">
            {DAYS_OF_WEEK.map((day) => (
              <div key={day} className="bg-card px-2 py-2 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {day}
              </div>
            ))}
            {days.map((day) => {
              const key = dateKey(day);
              const dayItems = itemsByDate.get(key) ?? [];
              const isCurrentMonth = day.getMonth() === currentMonth;
              const isToday = isSameDay(day, today);
              const isSelected = selectedDay ? isSameDay(day, selectedDay) : false;

              return (
                <button
                  key={dateKey(day)}
                  onClick={() => setSelectedDay(day)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDrop(day);
                  }}
                  className={cn(
                    "relative flex flex-col gap-0.5 bg-card p-1.5 text-left transition-all min-h-[80px] md:min-h-[100px] hover:bg-accent/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    !isCurrentMonth && "opacity-40",
                    isToday && "ring-2 ring-primary ring-inset",
                    isSelected && "bg-accent/70",
                  )}
                >
                  <div className={cn(
                    "text-xs font-medium mb-0.5",
                    isToday ? "text-primary" : isCurrentMonth ? "text-foreground" : "text-muted-foreground"
                  )}>
                    {day.getDate()}
                  </div>
                  {dayItems.length > 0 && (
                    <div className="flex flex-wrap gap-0.5">
                      {[...new Set(dayItems.map((item) => item.platform))].slice(0, 5).map((platform) => (
                        <span key={platform} className={cn("h-1.5 w-1.5 rounded-full", getPlatformConfig(platform).dotColor)} />
                      ))}
                    </div>
                  )}
                  {dayItems.length > 0 && (
                    <span className="absolute top-1 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary/20 px-1 text-[9px] font-bold text-primary">
                      {dayItems.length}
                    </span>
                  )}
                  {dayItems.length > 0 && (
                    <div className="hidden md:flex flex-col gap-px mt-0.5 overflow-hidden">
                      {dayItems.slice(0, 2).map((item) => {
                        const cfg = getPlatformConfig(item.platform);
                        return (
                          <div
                            key={item.id}
                            className={cn("truncate rounded px-1 py-px text-[9px] font-medium leading-tight", cfg.bgColor, cfg.color)}
                          >
                            {item.platform}
                          </div>
                        );
                      })}
                      {dayItems.length > 2 && (
                        <div className="text-[9px] text-muted-foreground pl-1">+{dayItems.length - 2}</div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Day detail sidebar */}
        {selectedDay && (
          <div className="hidden md:block w-80 shrink-0">
            <Card className="sticky top-6">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider">
                      {selectedDay.toLocaleDateString(undefined, { weekday: "long" })}
                    </div>
                    <div className="text-lg font-bold">
                      {selectedDay.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </div>
                  </div>
                  <Button size="icon-xs" variant="ghost" onClick={() => setSelectedDay(null)}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {(() => {
                  const key = dateKey(selectedDay);
                  const dayItems = itemsByDate.get(key) ?? [];
                  if (dayItems.length === 0) {
                    return <p className="text-sm text-muted-foreground py-4">No posts scheduled.</p>;
                  }
                  return (
                    <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                        {dayItems
                          .sort((a, b) => a.timestamp - b.timestamp)
                          .map((item) => (
                            <button
                              key={item.id}
                              onClick={() => {
                                setSelectedPost(item);
                                setShowMoreContent(false);
                              }}
                              className={cn(
                                "w-full text-left rounded-lg border border-border p-2.5 transition-all hover:bg-accent/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                item.type === "scheduled" && "cursor-grab",
                              )}
                              draggable={item.type === "scheduled"}
                              onDragStart={() => {
                                if (item.type === "scheduled") {
                                  handleDragStart(item.data as ScheduledPostDoc);
                                }
                              }}
                            >
                              <div className="flex items-center justify-between mb-1">
                                {renderPlatformBadge(item.platform)}
                                {renderStatusBadge(item.status)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {formatTime(item.timestamp)}
                                {item.draftData?.podName && ` · ${item.draftData.podName}`}
                              </div>
                            </button>
                          ))}
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    );
  }, [currentYear, currentMonth, itemsByDate, selectedDay, handleDragOver, handleDrop, handleDragStart, setSelectedPost, setShowMoreContent, getPlatformConfig, getStatusConfig, renderPlatformBadge, renderStatusBadge, formatTime]);

  // ─── Week View ───────────────────────────────────────────

  const weekView = useMemo(() => {
    const weekDays = getWeekDays(currentDate);
    const today = new Date();

    return (
      <div className="overflow-hidden rounded-xl border border-border">
        <div className="grid grid-cols-8 border-b border-border bg-card">
          <div className="p-2 text-xs font-semibold text-muted-foreground border-r border-border">Time</div>
          {weekDays.map((day) => {
            const isToday = isSameDay(day, today);
            return (
              <div
                key={day.toISOString()}
                className={cn(
                  "p-2 text-center text-xs font-semibold border-r border-border last:border-r-0",
                  isToday ? "text-primary" : "text-muted-foreground"
                )}
              >
                <div>{DAYS_OF_WEEK[(day.getDay() + 6) % 7]}</div>
                <div className={cn("text-lg font-bold", isToday && "text-primary")}>{day.getDate()}</div>
              </div>
            );
          })}
        </div>

        <div className="max-h-[600px] overflow-y-auto">
          {HOURS.map((hour) => (
            <div key={hour} className="grid grid-cols-8 border-b border-border last:border-b-0">
              <div className="border-r border-border bg-card px-2 py-1.5 text-xs text-muted-foreground">
                {hour === 0 ? "12am" : hour < 12 ? `${hour}am` : hour === 12 ? "12pm" : `${hour - 12}pm`}
              </div>
              {weekDays.map((day) => {
                const key = dateKey(day);
                const dayItems = itemsByDate.get(key) ?? [];
                const hourItems = dayItems.filter((item) => formatTimeHour(item.timestamp) === hour);

                return (
                  <div
                    key={day.toISOString() + "-" + hour}
                    className="min-h-[48px] border-r border-border last:border-r-0 p-0.5 transition-colors hover:bg-accent/30"
                    onDragOver={handleDragOver}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDrop(day, hour);
                    }}
                  >
                    {hourItems.map((item) => {
                      const cfg = getPlatformConfig(item.platform);
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setSelectedPost(item);
                            setShowMoreContent(false);
                          }}
                          draggable={item.type === "scheduled"}
                          onDragStart={() => {
                            if (item.type === "scheduled") handleDragStart(item.data);
                          }}
                          className={cn(
                            "w-full text-left rounded-md px-1.5 py-1 mb-0.5 text-[10px] font-medium truncate transition-all hover:brightness-125 focus:outline-none focus-visible:ring-1 focus-visible:ring-ring",
                            cfg.bgColor,
                            cfg.color,
                            item.type === "scheduled" && "cursor-grab",
                          )}
                          title={`${item.platform} · ${formatTime(item.timestamp)}`}
                        >
                          {item.platform}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    );
  }, [currentDate, itemsByDate, handleDragOver, handleDrop, handleDragStart, setSelectedPost, setShowMoreContent, getPlatformConfig, formatTime, formatTimeHour]);

  // ─── Detail Panel Content ─────────────────────────────────

  const detailContent = useMemo(() => {
    if (!selectedPost) return null;

    if (selectedPost.type === "scheduled") {
      const post = selectedPost.data;
      const draft = (drafts as DraftDoc[] | undefined)?.find((d) => d._id === post.draftId);
      const contentPreview = draft?.content ?? "";
      const truncated = contentPreview.length > 200;

      return (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            {renderPlatformBadge(post.platform)}
            {renderStatusBadge(post.status)}
          </div>

          {draft && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Content</div>
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm leading-relaxed">
                {showMoreContent || !truncated ? contentPreview : contentPreview.slice(0, 200) + "…"}
                {truncated && (
                  <button onClick={() => setShowMoreContent(!showMoreContent)} className="ml-1 text-xs text-primary hover:underline">
                    {showMoreContent ? "Show less" : "Show more"}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Schedule</div>
            <div className="text-sm">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Scheduled:</span>
                <span className="font-medium">{new Date(post.scheduledAt).toLocaleString()}</span>
              </div>
              {post.publishedAt && (
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-muted-foreground">Published:</span>
                  <span className="font-medium">{new Date(post.publishedAt).toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>

          {draft && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pod</div>
              <div className="text-sm font-medium">{draft.podName}</div>
            </div>
          )}

          {draft?.qualityScore && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quality Score</div>
              <div className="text-sm font-medium">
                Overall: {Math.round((draft.qualityScore.overall ?? 0) * 100)}%
              </div>
            </div>
          )}
        </div>
      );
    }

    // Draft detail
    const draft = selectedPost.data;
    const contentPreview = draft.content ?? "";
    const truncated = contentPreview.length > 200;

    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          {renderPlatformBadge(draft.platform)}
          {renderStatusBadge(draft.status)}
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Content</div>
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm leading-relaxed">
            {showMoreContent || !truncated ? contentPreview : contentPreview.slice(0, 200) + "…"}
            {truncated && (
              <button onClick={() => setShowMoreContent(!showMoreContent)} className="ml-1 text-xs text-primary hover:underline">
                {showMoreContent ? "Show less" : "Show more"}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pod</div>
          <div className="text-sm font-medium">{draft.podName}</div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Type</div>
          <div className="text-sm capitalize">{draft.contentType}</div>
        </div>

        {draft.qualityScore && (
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quality Score</div>
            <div className="text-sm font-medium">
              Overall: {Math.round((draft.qualityScore.overall ?? 0) * 100)}%
            </div>
          </div>
        )}
      </div>
    );
  }, [selectedPost, drafts, showMoreContent, renderPlatformBadge, renderStatusBadge, setShowMoreContent]);

  // ─── Loading states ─────────────────────────────────────────

  if (isWorkspaceLoading) {
    return (
      <div className="p-6 space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
        <div className="space-y-3">
          <div className="h-8 w-64 animate-pulse rounded bg-muted" />
          <div className="h-96 w-full animate-pulse rounded bg-muted" />
        </div>
      </div>
    );
  }

  // ─── Stats Bar ───────────────────────────────────────────

  const statsBar = (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <Card size="sm">
        <CardContent>
          <div className="text-xs text-muted-foreground">Total This Month</div>
          <div className="text-2xl font-bold">{stats.total}</div>
        </CardContent>
      </Card>
      <Card size="sm">
        <CardContent>
          <div className="text-xs text-muted-foreground mb-1">By Platform</div>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5">
            {Object.entries(stats.byPlatform).map(([platform, count]) => {
              const cfg = getPlatformConfig(platform);
              return (
                <span key={platform} className={cn("text-xs font-medium", cfg.color)}>
                  {cfg.label}: {count as number}
                </span>
              );
            })}
            {Object.keys(stats.byPlatform).length === 0 && <span className="text-xs text-muted-foreground">—</span>}
          </div>
        </CardContent>
      </Card>
      <Card size="sm">
        <CardContent>
          <div className="text-xs text-muted-foreground mb-1">By Status</div>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5">
            {Object.entries(stats.byStatus).map(([status, count]) => {
              const cfg = getStatusConfig(status);
              return (
                <span key={status} className={cn("text-xs font-medium", cfg.color)}>
                  {cfg.label}: {count as number}
                </span>
              );
            })}
            {Object.keys(stats.byStatus).length === 0 && <span className="text-xs text-muted-foreground">—</span>}
          </div>
        </CardContent>
      </Card>
      <Card size="sm">
        <CardContent>
          <div className="text-xs text-muted-foreground">Scheduled</div>
          <div className="text-2xl font-bold">{(stats.byStatus["scheduled"] as number) ?? 0}</div>
        </CardContent>
      </Card>
    </div>
  );

  // ─── Platform Filters ─────────────────────────────────────

  const platformFilters = (
    <div className="flex flex-wrap gap-2">
      {PLATFORM_FILTERS.map((filter) => {
        const count = filter.key === "all"
          ? calendarItems.length
          : (platformCounts[filter.key] ?? 0);
        const isActive = platformFilter === filter.key;
        return (
          <Button
            key={filter.key}
            variant={isActive ? "default" : "outline"}
            size="sm"
            onClick={() => setPlatformFilter(filter.key)}
            className="gap-1.5"
          >
            {filter.key !== "all" && renderPlatformDot(filter.key)}
            {filter.label}
            {count > 0 && (
              <span className={cn(
                "ml-0.5 inline-flex items-center justify-center rounded-full px-1.5 text-[10px] font-bold leading-none",
                isActive ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
              )}>
                {count}
              </span>
            )}
          </Button>
        );
      })}
    </div>
  );

  // ─── Main Render ──────────────────────────────────────────

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="shrink-0 border-b border-border bg-card px-6 py-4">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Calendar</h1>
              <p className="text-sm text-muted-foreground">Content scheduling and publishing timeline</p>
            </div>
            <div className="flex items-center gap-2">
              {/* Google Calendar Integration */}
              {!calendarIntegration ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleConnectGoogleCalendar}
                  disabled={isConnectingCalendar || !workspaceId}
                  className="gap-1.5"
                >
                  {isConnectingCalendar ? (
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                      <path d="M20.15 9.15H18.5V4.5H13.85V2.85H11.15V4.5H6.5V9.15H4.85V11.85H6.5V16.5H11.15V18.15H13.85V16.5H18.5V11.85H20.15V9.15Z" fill="#4285F4"/>
                      <path d="M11.15 4.5H6.5V9.15H11.15V4.5Z" fill="#EA4335"/>
                      <path d="M18.5 4.5H13.85V9.15H18.5V4.5Z" fill="#FBBC04"/>
                      <path d="M11.15 11.85H6.5V16.5H11.15V11.85Z" fill="#34A853"/>
                      <path d="M18.5 11.85H13.85V16.5H18.5V11.85Z" fill="#4285F4"/>
                    </svg>
                  )}
                  Connect Calendar
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  {calendarIntegration.lastSyncedAt && (
                    <span className="text-xs text-muted-foreground">
                      Last synced: {new Date(calendarIntegration.lastSyncedAt).toLocaleString()}
                    </span>
                  )}
                  {calendarIntegration.status === "expired" && (
                    <span className="inline-flex items-center rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-400">
                      Token expired
                    </span>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleSyncCalendar}
                    disabled={isSyncing || calendarIntegration.status === "disconnected" || calendarIntegration.status === "expired"}
                    className="gap-1.5"
                  >
                    {isSyncing ? (
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    ) : (
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                    )}
                    Sync Now
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleDisconnectCalendar}
                    className="text-muted-foreground hover:text-destructive"
                    title="Disconnect Google Calendar"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.181 8.68l-4.864 4.864m0 0l4.864 4.864m-4.864-4.864h10.858M6.545 4.5h10.91A2.545 2.545 0 0120 7.045v9.91A2.545 2.545 0 0117.455 19.5H6.545A2.545 2.545 0 014 16.955v-9.91A2.545 2.545 0 016.545 4.5z" />
                    </svg>
                  </Button>
                </div>
              )}
              <Button size="sm" variant="outline" onClick={goToToday}>Today</Button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Button size="icon-sm" variant="outline" onClick={() => viewMode === "month" ? navigateMonth(-1) : navigateWeek(-1)}>←</Button>
              <div className="min-w-[160px] text-center font-semibold">
                {viewMode === "month"
                  ? `${MONTHS[currentMonth]} ${currentYear}`
                  : (() => {
                      const wk = getWeekDays(currentDate);
                      return `${wk[0].toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${wk[6].toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
                    })()
                }
              </div>
              <Button size="icon-sm" variant="outline" onClick={() => viewMode === "month" ? navigateMonth(1) : navigateWeek(1)}>→</Button>
            </div>

            <Select value={viewMode} onValueChange={(val: string | null) => val && setViewMode(val as ViewMode)}>
              <SelectTrigger size="sm" className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="month">Month</SelectItem>
                <SelectItem value="week">Week</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {platformFilters}
        </div>
      </div>

      {/* Stats */}
      <div className="shrink-0 px-6 pt-4">
        {statsBar}
      </div>

      {/* Calendar */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {calendarItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center animate-fade-in-up">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted mb-4">
              <CalendarIcon className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-base font-medium text-foreground">No content scheduled</p>
            <p className="text-sm text-muted-foreground mt-1">Create drafts to see them appear on your calendar.</p>
          </div>
        ) : (
          viewMode === "month" ? monthView : weekView
        )}
      </div>

      {/* Detail Dialog */}
      <Dialog
        open={selectedPost !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPost(null);
            setShowMoreContent(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedPost && renderPlatformBadge(selectedPost.data.platform)}
              Post Details
            </DialogTitle>
            <DialogDescription>
              {selectedPost?.type === "scheduled"
                ? "Scheduled post details and actions"
                : "Draft content details"}
            </DialogDescription>
          </DialogHeader>
          {detailContent}
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>

      {/* Toast */}
      <Toast message={toastMessage} visible={toastVisible} type={toastType} />
    </div>
  );
}
