"use client";

import { useCurrentWorkspace } from "@/lib/use-workspace";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const POD_LIST = [
  { name: "CMO", description: "Chief Marketing Officer — orchestrates all pods, strategy alignment", category: "Orchestration", color: "blue" },
  { name: "Strategy Brain", description: "Avatar, offer, awareness, mechanism extraction and positioning", category: "Strategy", color: "sky" },
  { name: "Content Factory", description: "Multi-platform content generation with brand voice", category: "Content", color: "blue" },
  { name: "Compliance Guard", description: "Brand safety, legal compliance, quality gates, regulatory checks", category: "Safety", color: "red" },
  { name: "SEO Engine", description: "GEO/AEO optimization, keyword targeting, ranking strategy", category: "Organic", color: "green" },
  { name: "Paid Growth", description: "Ad campaigns, bidding, audience targeting, budget management", category: "Paid", color: "amber" },
  { name: "Engagement Hub", description: "Community engagement, social listening, conversation management", category: "Engagement", color: "pink" },
  { name: "Email Engine", description: "Drip campaigns, newsletter, cold outreach sequences", category: "Outreach", color: "cyan" },
  { name: "Image Studio", description: "Visual content creation with GPT-Image-2, brand-consistent graphics", category: "Creative", color: "slate" },
  { name: "CRO Lab", description: "A/B testing, conversion optimization, landing page experiments", category: "Optimization", color: "orange" },
  { name: "Analytics", description: "Performance tracking, ROI reporting, insight generation", category: "Insights", color: "teal" },
  { name: "Sales Machine", description: "Lead scoring, CRM sync, cold outreach, pipeline management", category: "Revenue", color: "emerald" },
  { name: "Growth & Retention", description: "User lifecycle, churn prevention, upsell and expansion", category: "Retention", color: "rose" },
] as const;

const CATEGORY_COLORS: Record<string, string> = {
  Orchestration: "bg-blue-600/15 text-blue-700 dark:text-blue-300",
  Strategy: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  Content: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
  Safety: "bg-red-500/15 text-red-700 dark:text-red-400",
  Organic: "bg-green-500/15 text-green-700 dark:text-green-400",
  Paid: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  Engagement: "bg-pink-500/15 text-pink-700 dark:text-pink-400",
  Outreach: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-400",
  Creative: "bg-slate-500/15 text-slate-700 dark:text-slate-400",
  Optimization: "bg-orange-500/15 text-orange-700 dark:text-orange-400",
  Insights: "bg-teal-500/15 text-teal-700 dark:text-teal-400",
  Revenue: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  Retention: "bg-rose-500/15 text-rose-700 dark:text-rose-400",
};

export default function PodsPage() {
  useCurrentWorkspace(); // Hook call retained for future workspace-gated content

  return (
    <div className="p-6 space-y-6 animate-fade-in-up">
      <div className="animate-fade-in-up">
        <h1 className="text-3xl font-bold tracking-tight">Pods</h1>
        <p className="text-muted-foreground">AI marketing specialist pods — 13 autonomous agents powering your marketing</p>
      </div>

      {/* Pod Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 stagger-children">
        {POD_LIST.map((pod, i) => (
          <Card
            key={pod.name}
            className="relative overflow-hidden card-lift interactive animate-fade-in-up"
            style={{ animationDelay: `${i * 30}ms` }}
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-cyan-500 opacity-60" />
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{pod.name}</CardTitle>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_COLORS[pod.category] ?? "bg-gray-500/15 text-gray-700"}`}>
                  {pod.category}
                </span>
              </div>
              <CardDescription className="text-xs mt-1">{pod.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-yellow-500 inline-block animate-pulse-glow" />
                  Ready
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Pipeline Visualization */}
      <Card>
        <CardHeader>
          <CardTitle>Pod Pipeline</CardTitle>
          <CardDescription>How pods collaborate to produce marketing output</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="space-y-2">
            <p className="font-medium">Strategy Flow</p>
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="rounded-md bg-blue-600/15 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300">CMO</span>
              <span>→</span>
              <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-400">Strategy Brain</span>
              <span>→</span>
              <span className="rounded-md bg-blue-500/15 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-400">Content Factory</span>
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-medium">Quality Gate</p>
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="rounded-md bg-blue-500/15 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-400">Content</span>
              <span>→</span>
              <span className="rounded-md bg-red-500/15 px-2 py-0.5 text-xs font-medium text-red-700 dark:text-red-400">Compliance Guard</span>
              <span>→</span>
              <span className="rounded-md bg-blue-600/15 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300">Human Approval</span>
              <span>→</span>
              <span className="rounded-md bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">Distribution</span>
            </div>
          </div>
          <div className="space-y-2">
            <p className="font-medium">Revenue Loop</p>
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="rounded-md bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">SEO</span>
              <span>+</span>
              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">Paid</span>
              <span>+</span>
              <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-xs font-medium text-cyan-700 dark:text-cyan-400">Email</span>
              <span>→</span>
              <span className="rounded-md bg-pink-500/15 px-2 py-0.5 text-xs font-medium text-pink-700 dark:text-pink-400">Engagement</span>
              <span>→</span>
              <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">Sales</span>
              <span>→</span>
              <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-xs font-medium text-rose-700 dark:text-rose-400">Retention</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}