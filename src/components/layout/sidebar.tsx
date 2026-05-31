"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace-context";
import { useQuery } from "convex/react";
import { api } from "@/lib/api";
import { useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  LayoutDashboard,
  Inbox,
  Rss,
  Palette,
  Megaphone,
  FileText,
  CalendarDays,
  Brain,
  BookOpen,
  Cpu,
  ShieldCheck,
  Bug,
  Settings,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";

interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

const navSections = [
  {
    label: "Overview",
    items: [
      { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { name: "Inbox", href: "/inbox", icon: Inbox, badge: "pending" },
      { name: "Feed", href: "/feed", icon: Rss },
    ] as NavItem[],
  },
  {
    label: "Marketing",
    items: [
      { name: "Brand Kit", href: "/brand-kit", icon: Palette },
      { name: "Campaigns", href: "/campaigns", icon: Megaphone },
      { name: "Content", href: "/content", icon: FileText },
      { name: "Calendar", href: "/calendar", icon: CalendarDays },
    ] as NavItem[],
  },
  {
    label: "Intelligence",
    items: [
      { name: "Memory", href: "/memory", icon: Brain },
      { name: "Knowledgebase", href: "/knowledgebase", icon: BookOpen },
      { name: "Pods", href: "/pods", icon: Cpu },
    ] as NavItem[],
  },
  {
    label: "System",
    items: [
      { name: "Quality", href: "/quality", icon: ShieldCheck },
      { name: "Debug", href: "/debug", icon: Bug },
      { name: "Settings", href: "/settings", icon: Settings },
    ] as NavItem[],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { workspaceId } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isPressed, setIsPressed] = useState(false);

  const pendingCount = useQuery(
    api.approval.queries.getPending,
    workspaceId ? { workspaceId } : "skip"
  );

  const inboxBadge = pendingCount?.length ?? 0;

  const sidebarContent = (
    <div className="flex h-full flex-col">
      {/* Logo Area — slightly elevated with subtle background */}
      <div className="flex h-14 items-center justify-between border-b px-4">
        <Link
          href="/dashboard"
          className="interactive flex items-center gap-2 rounded-md px-1 py-1"
        >
          <span className="text-xl font-bold tracking-tight bg-linear-to-r from-primary to-primary/80 bg-clip-text text-transparent">
            LyraIQ
          </span>
        </Link>
        <ThemeToggle />
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Main navigation">
        {navSections.map((section) => (
          <div key={section.label} className="mb-4">
            <div className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">
              {section.label}
            </div>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
                const showBadge = item.badge === "pending" && inboxBadge > 0;
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "interactive group flex items-center justify-between gap-3 rounded-md px-3 py-1.5 text-sm font-medium outline-none",
                      "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )}
                  >
                    <div className="flex items-center gap-2.5 transition-transform duration-150 group-hover:translate-x-0.5">
                      <Icon className={cn(
                        "h-4 w-4 shrink-0 transition-colors duration-150",
                        isActive ? "text-primary" : "text-muted-foreground group-hover:text-accent-foreground"
                      )} aria-hidden="true" />
                      {item.name}
                    </div>
                    {showBadge && (
                      <span className="animate-scale-in inline-flex items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground min-w-[18px]">
                        {inboxBadge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t p-4">
        <p className="text-[10px] text-muted-foreground/60">LyraIQ Marketing OS v0.1</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile hamburger — premium press state */}
      <button
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        onMouseDown={() => setIsPressed(true)}
        onMouseUp={() => setIsPressed(false)}
        onMouseLeave={() => setIsPressed(false)}
        className={cn(
          "fixed top-3 left-3 z-50 flex h-10 w-10 items-center justify-center rounded-lg border border-input bg-background shadow-sm md:hidden interactive",
          isPressed && "scale-95",
          "ring-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        )}
        aria-label="Toggle navigation"
      >
        {mobileOpen ? (
          <X className="h-5 w-5" />
        ) : (
          <Menu className="h-5 w-5" />
        )}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity duration-200 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar — smooth transform */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 bg-card border-r transition-transform duration-300 ease-out-quart will-change-transform md:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex h-full w-64 shrink-0 flex-col border-r bg-card">
        {sidebarContent}
      </aside>
    </>
  );
}
