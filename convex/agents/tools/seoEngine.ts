import { createTool } from "@convex-dev/agent";
import { z } from "zod/v3";
import {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  createCampaignArtifact,
} from "./shared";

// ═══════════════════════════════════════════════════
// SEO ENGINE — Organic Discovery Tools
// ═══════════════════════════════════════════════════

export const seoEngineTools = {
  getBrandContext,
  getCampaignArtifacts,
  writeAgentTrace,
  createCampaignArtifact,

  keywordResearch: createTool({
    description: "Perform keyword research with intent tagging (navigational, informational, commercial, transactional). Returns keyword clusters mapped to awareness levels.",
    inputSchema: z.object({
      workspaceId: z.string(),
      seedKeywords: z.array(z.string()).describe("Starting keywords from brand context"),
      awarenessLevel: z.optional(z.enum(["UNAWARE", "PROBLEM_AWARE", "SOLUTION_AWARE", "PRODUCT_AWARE", "MOST_AWARE"])),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          seedKeywords: input.seedKeywords,
          awarenessLevel: input.awarenessLevel ?? "SOLUTION_AWARE",
          intentMapping: {
            navigational: { awareness: "PRODUCT_AWARE", conversion: "low", volume: "low" },
            informational: { awareness: "UNAWARE", conversion: "low", volume: "high" },
            commercial: { awareness: "SOLUTION_AWARE", conversion: "medium", volume: "medium" },
            transactional: { awareness: "MOST_AWARE", conversion: "high", volume: "varies" },
          },
          note: "Agent should expand seed keywords into clusters with search intent, volume estimates, and difficulty levels.",
        };
      } catch (error) {
        console.error(`[keywordResearch] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  contentGap: createTool({
    description: "Identify content gaps by comparing current content coverage against competitors and search demand.",
    inputSchema: z.object({
      workspaceId: z.string(),
      currentTopics: z.array(z.string()).describe("Topics currently covered"),
      competitorTopics: z.optional(z.array(z.string())).describe("Topics competitors cover"),
      targetKeywords: z.array(z.string()).describe("Keywords to target"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          gaps: input.targetKeywords.filter((k) => !input.currentTopics.some((t) => k.toLowerCase().includes(t.toLowerCase()))),
          currentCoverage: input.currentTopics.length,
          competitorCoverage: input.competitorTopics?.length ?? 0,
          note: "Agent should prioritize gaps by search volume and awareness-level alignment.",
        };
      } catch (error) {
        console.error(`[contentGap] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  schemaMarkup: createTool({
    description: "Generate structured data/schema markup for pages. Supports Article, FAQ, HowTo, Organization, Product schemas.",
    inputSchema: z.object({
      pageType: z.enum(["article", "faq", "howto", "organization", "product", "review", "video"]),
      content: z.string().describe("Page content to generate schema from"),
      url: z.optional(z.string()).describe("Page URL"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          schemaType: input.pageType,
          note: "Agent should generate complete JSON-LD structured data matching the Schema.org specification for the given page type and content.",
          fields: {
            article: ["headline", "description", "author", "datePublished", "image"],
            faq: ["question + acceptedAnswer pairs"],
            howto: ["name", "description", "steps", "tools", "totalTime"],
            organization: ["name", "url", "logo", "sameAs", "contactPoint"],
            product: ["name", "description", "image", "brand", "offers", "aggregateRating"],
            review: ["itemReviewed", "reviewRating", "author", "datePublished"],
            video: ["name", "description", "thumbnailUrl", "uploadDate", "duration"],
          }[input.pageType],
        };
      } catch (error) {
        console.error(`[schemaMarkup] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  aeoOptimizer: createTool({
    description: "AI Engine Optimization suite. Includes tools for citation tracking, content extractability, crawler management, llms.txt generation, and platform-specific GEO strategies.",
    inputSchema: z.object({
      workspaceId: z.string(),
      tool: z.enum(["citationTracker", "contentExtractability", "aiCrawlerManagement", "llmsTxtGenerator", "platformGeoStrategies"]).describe("AEO sub-tool to run"),
      url: z.optional(z.string()).describe("Site URL for analysis"),
      content: z.optional(z.string()).describe("Content to optimize"),
    }),
    execute: async (_ctx, input) => {
      try {
        const subToolGuides: Record<string, object> = {
          citationTracker: {
            description: "Track when content is cited by AI engines",
            output: "Agent should check for mentions in ChatGPT, Perplexity, Google AI Overviews",
            metrics: ["citation_count", "citation_accuracy", "citation_volume_trend"],
          },
          contentExtractability: {
            description: "Format content for AI extraction",
            format: "TL;DR pattern, QAE (Question-Answer-Evidence), answer-first paragraphs, structured data sections",
            note: "Agent should restructure content with clear Q&A format, concise answers first, evidence following",
          },
          aiCrawlerManagement: {
            description: "Configure robots.txt for AI crawlers",
            rules: {
              training_crawlers: "Block (GPTBot, CCBot)",
              index_crawlers: "Allow with rate limits (Google-Extended)",
              real_time_crawlers: "Full access (PerplexityBot)",
            },
          },
          llmsTxtGenerator: {
            description: "Generate /llms.txt and /pricing.md for AI agent discovery",
            sections: ["Company summary", "Products/services", "Pricing", "FAQ", "Contact"],
          },
          platformGeoStrategies: {
            chatgpt: "Structured summaries + citations",
            perplexity: "QAE format + authoritative sources",
            google_overviews: "Entity clarity + E-E-A-T signals + structured data",
          },
        };
        return { success: true, ...(subToolGuides[input.tool] ?? { error: "Unknown AEO sub-tool" }) };
      } catch (error) {
        console.error(`[aeoOptimizer] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),

  technicalAudit: createTool({
    description: "Perform a technical SEO audit checklist. Returns structured audit items.",
    inputSchema: z.object({
      siteUrl: z.string().describe("Website URL to audit"),
    }),
    execute: async (_ctx, input) => {
      try {
        return {
          success: true,
          siteUrl: input.siteUrl,
          checklist: [
            { category: "Crawlability", items: ["robots.txt configuration", "XML sitemap", "canonical tags", "internal linking structure"] },
            { category: "Performance", items: ["Core Web Vitals (LCP, FID, CLS)", "Image optimization", "Code splitting", "CDN configuration"] },
            { category: "Indexation", items: ["meta robots tags", "duplicate content", "hreflang tags", "pagination"] },
            { category: "Structured Data", items: ["JSON-LD validation", "Schema.org types", "Breadcrumb schema", "FAQ schema"] },
            { category: "AEO Readiness", items: ["/llms.txt presence", "QAE format", "Concise answer paragraphs", "Entity markup"] },
          ],
          note: "Agent should expand each item with specific findings and recommendations based on site analysis.",
        };
      } catch (error) {
        console.error(`[technicalAudit] Error:`, error);
        return { success: false, error: error instanceof Error ? error.message : String(error) };
      }
    },
  }),
};