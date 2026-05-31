import { v } from "convex/values";

// ═══ POD-SPECIFIC SELF-CHECK CRITERIA ═══
// Each pod evaluates its own output against these criteria before
// passing downstream. Scores are 0-1 where 1 = perfect.

export type PodName =
  | "contentFactory"
  | "strategyBrain"
  | "complianceGuard"
  | "distribution"
  | "imageStudio"
  | "seoEngine"
  | "paidGrowth"
  | "emailEngine"
  | "salesMachine"
  | "engagementHub"
  | "analytics"
  | "foundationLayer"
  | "croLab"
  | "growthRetention";

export interface CheckCriterion {
  name: string;
  weight: number;
  evaluate: (content: string, context: SelfCheckContext) => number;
}

export interface SelfCheckContext {
  platform?: string;
  content: string;
  metadata?: Record<string, unknown>;
}

export interface SelfCheckResult {
  podName: string;
  totalScore: number;
  criteria: CriterionResult[];
  passed: boolean;
  passedAt: number;
}

export interface CriterionResult {
  name: string;
  weight: number;
  score: number;
  details: string;
}

const PASS_THRESHOLD = 0.6;

// ═══ CONTENT FACTORY ═══
// Verifies content quality: CTA, awareness tagging, platform fit, voice

const contentFactoryCriteria: CheckCriterion[] = [
  {
    name: "CTA present",
    weight: 0.25,
    evaluate: (content) => {
      const ctaPatterns = [
        /\b(click|tap|subscribe|follow|share|comment|DM|download|sign up|join|get started|learn more|read more|try\b|buy\b|order\b|book\b|schedule|register)\b/i,
        /\b(link in bio|link below|tap the link|check the link|head over to)\b/i,
        /\?\s*$/, // ends with question mark (engagement CTA)
      ];
      const hasCta = ctaPatterns.some((p) => p.test(content));
      return hasCta ? 1 : 0;
    },
  },
  {
    name: "Awareness level tagged",
    weight: 0.2,
    evaluate: (content, ctx) => {
      const awarenessLevels = ["unaware", "problem_aware", "solution_aware", "most_aware"];
      const meta = ctx.metadata ?? {};
      const tagged = awarenessLevels.some(
        (level) =>
          content.toLowerCase().includes(level.replace("_", " ")) ||
          meta.awarenessLevel === level ||
          meta.awareness_level === level,
      );
      return tagged ? 1 : 0;
    },
  },
  {
    name: "Platform constraints met",
    weight: 0.25,
    evaluate: (content, ctx) => {
      const platform = (ctx.platform ?? "").toLowerCase();
      const length = content.length;

      const limits: Record<string, { max: number; min: number }> = {
        x: { max: 280, min: 10 },
        twitter: { max: 280, min: 10 },
        linkedin: { max: 3000, min: 50 },
        instagram: { max: 2200, min: 20 },
        facebook: { max: 63206, min: 20 },
        email: { max: 50000, min: 100 },
      };

      const constraint = limits[platform];
      if (!constraint) return 0.7; // Unknown platform — partial credit
      if (length > constraint.max) return 0;
      if (length < constraint.min) return 0.3;
      return 1;
    },
  },
  {
    name: "Brand voice score",
    weight: 0.3,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      if (typeof meta.voiceScore === "number") return meta.voiceScore;
      const sentences = content.split(/[.!?]+/).filter(Boolean);
      if (sentences.length === 0) return 0.2;
      const avgLen = content.length / sentences.length;
      const varietyScore = avgLen >= 8 && avgLen <= 30 ? 0.9 : 0.5;
      const hasEnDash = /[—–]/.test(content) ? 0.05 : 0;
      const avoidedJargon = !/\bsynergy\b|\bleverage\b|\bparadigm\b|\broi\b/i.test(content) ? 0.05 : 0;
      return Math.min(1, varietyScore + hasEnDash + avoidedJargon);
    },
  },
];

// ═══ STRATEGY BRAIN ═══
// Verifies strategic artifacts: ICP completeness, positioning, awareness map

const strategyBrainCriteria: CheckCriterion[] = [
  {
    name: "ICP complete",
    weight: 0.3,
    evaluate: (content) => {
      const icpFields = [
        /\b(demographic|industry|company size|role|title|pain|challenge|goal)\b/i,
        /\bideal customer profile\b/i,
        /\btarget audience\b/i,
      ];
      const matchCount = icpFields.filter((p) => p.test(content)).length;
      return matchCount >= 2 ? 1 : matchCount === 1 ? 0.5 : 0;
    },
  },
  {
    name: "Positioning defensible",
    weight: 0.3,
    evaluate: (content) => {
      const hasDifferentiator = /\b(unlike|only|first|exclusive|proprietary|unique)\b/i.test(content);
      const hasCompetitor = /\b(compet|alternative|versus|vs)\b/i.test(content);
      const hasMarket = /\b(market|segment|niche|space)\b/i.test(content);
      const score = (hasDifferentiator ? 0.4 : 0) + (hasCompetitor ? 0.3 : 0) + (hasMarket ? 0.3 : 0);
      return Math.min(1, score);
    },
  },
  {
    name: "Awareness map covers all 4 levels",
    weight: 0.4,
    evaluate: (content) => {
      const levels = [
        { name: "unaware", patterns: [/\bunaware\b/i, /\bdon't know\b/i, /\bnot aware\b/i] },
        { name: "problem_aware", patterns: [/\bproblem.aware\b/i, /\bproblem\b/i] },
        { name: "solution_aware", patterns: [/\bsolution.aware\b/i, /\bsolution\b/i] },
        { name: "most_aware", patterns: [/\bmost.aware\b/i, /\bready to buy\b/i, /\bmost aware\b/i] },
      ];
      const covered = levels.filter((l) => l.patterns.some((p) => p.test(content))).length;
      return covered / 4;
    },
  },
];

// ═══ COMPLIANCE GUARD ═══
// Verifies regulatory compliance and brand voice alignment

const complianceGuardCriteria: CheckCriterion[] = [
  {
    name: "Regulatory check passed",
    weight: 0.55,
    evaluate: (content) => {
      const redFlags = [
        /\bguarantee\b/i,
        /\brisk.free\b/i,
        /\b100%\b.*\b(result|return|success)\b/i,
        /\bno risk\b/i,
        /\bproven\b/i,
        /\bFDA approved\b/i,
        /\bcure\b/i,
      ];
      const violations = redFlags.filter((p) => p.test(content)).length;
      if (violations >= 3) return 0;
      if (violations >= 1) return 0.4;
      return 1;
    },
  },
  {
    name: "Brand voice score",
    weight: 0.45,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      if (typeof meta.voiceScore === "number") return meta.voiceScore;
      const hasAvoidWords = /\bsynergy\b|\bleverage\b|\bparadigm\b/i.test(content);
      const hasProfessionalTone = !/\bwtf\b|\bomg\b|\blol\b/i.test(content) || ctx.platform === "x";
      const hasClearLanguage = content.split(/[.!?]+/).filter(Boolean).length >= 1;
      let score = 0.5;
      if (!hasAvoidWords) score += 0.2;
      if (hasProfessionalTone) score += 0.15;
      if (hasClearLanguage) score += 0.15;
      return Math.min(1, score);
    },
  },
];

// ═══ DISTRIBUTION ═══
// Verifies scheduling and timing constraints

const distributionCriteria: CheckCriterion[] = [
  {
    name: "Scheduled within active hours",
    weight: 0.35,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      if (typeof meta.scheduledHour === "number" && typeof meta.activeHoursStart === "number" && typeof meta.activeHoursEnd === "number") {
        const hour = meta.scheduledHour as number;
        const start = meta.activeHoursStart as number;
        const end = meta.activeHoursEnd as number;
        if (hour >= start && hour <= end) return 1;
        return 0.3;
      }
      return 0.8;
    },
  },
  {
    name: "Jitter applied",
    weight: 0.2,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      if (meta.jitterApplied === true) return 1;
      if (meta.jitterApplied === false) return 0.3;
      return 0.5;
    },
  },
  {
    name: "Platform rate limit safe",
    weight: 0.25,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      if (typeof meta.postsToday === "number" && typeof meta.maxDailyPosts === "number") {
        const ratio = (meta.postsToday as number) / (meta.maxDailyPosts as number);
        if (ratio >= 1) return 0;
        if (ratio >= 0.8) return 0.5;
        return 1;
      }
      return 0.7;
    },
  },
  {
    name: "Content fits platform format",
    weight: 0.2,
    evaluate: (content, ctx) => {
      const platform = (ctx.platform ?? "").toLowerCase();
      const hasHashtags = /#\w+/.test(content);
      const hasMentions = /@\w+/.test(content);
      if (platform === "instagram" || platform === "x" || platform === "twitter") {
        return hasHashtags ? 1 : 0.4;
      }
      if (platform === "linkedin") {
        return content.length > 100 ? 1 : 0.4;
      }
      return 0.8;
    },
  },
];

// ═══ IMAGE STUDIO ═══
// Verifies image generation quality: prompt clarity, text rendering, brand, aspect ratio

const imageStudioCriteria: CheckCriterion[] = [
  {
    name: "Visual prompt quality",
    weight: 0.3,
    evaluate: (content) => {
      // Check for specificity markers in image prompts
      const hasStyle = /\b(photorealistic|illustration|minimalist|flat design|3d render|watercolor|sketch|vector|cinematic)\b/i.test(content);
      const hasSubject = /\b(logo|hero image|thumbnail|banner|social card|infographic|diagram|chart|icon)\b/i.test(content);
      const hasMood = /\b(warm|cool|professional|playful|dramatic|soft|bold|elegant|modern|vintage)\b/i.test(content);
      let score = 0.3;
      if (hasStyle) score += 0.25;
      if (hasSubject) score += 0.25;
      if (hasMood) score += 0.2;
      return Math.min(1, score);
    },
  },
  {
    name: "Text-in-image check",
    weight: 0.25,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      // Flag when text overlay is expected but no text specification given
      const needsTextOverlay = /\b(quote|statistic|announcement|headline|offer|price|discount)\b/i.test(content);
      const hasTextSpec = /\b(text overlay|typography|font|lettering|caption|title card)\b/i.test(content)
        || typeof meta.textOverlay === "string";
      if (!needsTextOverlay) return 1; // No text needed — pass
      return hasTextSpec ? 1 : 0.2; // Needs text but no spec — low score
    },
  },
  {
    name: "Brand colors check",
    weight: 0.2,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      // Check if brand colors are referenced in the prompt
      const hasHexColor = /#[0-9a-fA-F]{3,6}/.test(content);
      const hasNamedColor = /\b(red|blue|green|orange|purple|yellow|black|white|navy|teal|coral|gold|silver)\b/i.test(content);
      const hasBrandColorMeta = typeof meta.brandColors !== "undefined"
        || typeof meta.primaryColor !== "undefined"
        || typeof meta.brandColor !== "undefined";
      if (hasBrandColorMeta) return 1;
      if (hasHexColor) return 0.9;
      if (hasNamedColor) return 0.6;
      // No color specification — might default to brand kit, give partial credit
      return 0.4;
    },
  },
  {
    name: "Aspect ratio check",
    weight: 0.25,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      const platform = (ctx.platform ?? "").toLowerCase();
      // Standard aspect ratios per platform
      const platformRatios: Record<string, string[]> = {
        instagram: ["1:1", "4:5", "9:16"],
        x: ["16:9", "1:1"],
        twitter: ["16:9", "1:1"],
        linkedin: ["1.91:1", "1:1"],
        facebook: ["1.91:1", "1:1"],
        email: ["3:1", "2:1"],
      };
      // Check if aspect ratio is specified
      const hasRatio = /\b(aspect ratio|16:9|1:1|4:5|9:16|4:3|3:1|2:1|1.91:1)\b/i.test(content)
        || typeof meta.aspectRatio === "string";
      if (!hasRatio && platformRatios[platform]) {
        return 0.3; // Missing ratio for a platform that needs it
      }
      if (!hasRatio) return 0.6; // No ratio but unknown platform
      return 1;
    },
  },
];

// ═══ SEO ENGINE ═══
// Verifies SEO artifacts: keyword density, meta descriptions, heading structure, internal linking

const seoEngineCriteria: CheckCriterion[] = [
  {
    name: "Keyword density",
    weight: 0.3,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      const keywords = Array.isArray(meta.keywords) ? meta.keywords as string[] : [];
      if (keywords.length === 0) {
        // Try extracting from content markers
        const kwMatch = content.match(/\bkeyword[s]?\b[:\-=]\s*(.+)/i);
        if (!kwMatch) return 0.5; // No keywords specified — partial credit
      }
      // Count keyword occurrences in content (case-insensitive)
      const targetKeywords = Array.isArray(meta.keywords)
        ? (meta.keywords as string[])
        : content.match(/\b(keyword|key phrase|target term)\b[:\-=]\s*(.+)/i)?.[2]?.split(",") ?? [];
      if (targetKeywords.length === 0) return 0.5;
      const wordCount = content.split(/\s+/).length;
      if (wordCount < 5) return 0;
      let totalOccurrences = 0;
      for (const kw of targetKeywords) {
        const kwTrimmed = kw.trim();
        if (kwTrimmed.length > 0) {
          const regex = new RegExp(kwTrimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
          const matches = content.match(regex);
          totalOccurrences += matches ? matches.length : 0;
        }
      }
      // Ideal density: 1-3% (occurrences / total words)
      const density = totalOccurrences / wordCount;
      if (density >= 0.01 && density <= 0.03) return 1;
      if (density > 0.03 && density <= 0.05) return 0.7; // Slightly over-optimized
      if (density > 0.05) return 0.3; // Keyword stuffing
      if (density > 0) return 0.5; // Under-optimized
      return 0;
    },
  },
  {
    name: "Meta description length",
    weight: 0.25,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      // Extract meta description from content or metadata
      const metaDesc = (typeof meta.metaDescription === "string" ? meta.metaDescription : "")
        || content.match(/meta\s*description[:\s]+(.+?)(?:\n|$)/i)?.[1]
        || "";
      if (metaDesc.length === 0) return 0.4; // Missing meta description
      // Ideal: 120-160 characters
      if (metaDesc.length >= 120 && metaDesc.length <= 160) return 1;
      if (metaDesc.length >= 50 && metaDesc.length < 120) return 0.7; // Too short
      if (metaDesc.length > 160 && metaDesc.length <= 200) return 0.6; // Slightly too long
      return 0.3; // Way too long or too short
    },
  },
  {
    name: "Heading structure",
    weight: 0.25,
    evaluate: (content) => {
      const h1Count = (content.match(/^#\s+/gm) || []).length;
      const h2Count = (content.match(/^##\s+/gm) || []).length;
      const h3Count = (content.match(/^###\s+/gm) || []).length;
      // Good structure: exactly 1 H1, multiple H2s
      let score = 0;
      if (h1Count === 1) score += 0.4;
      if (h1Count === 0 && content.length < 200) score += 0.2; // Short content may not need H1
      if (h2Count >= 2) score += 0.4;
      if (h2Count === 1) score += 0.2;
      if (h3Count >= 1) score += 0.2;
      return Math.min(1, score);
    },
  },
  {
    name: "Internal linking",
    weight: 0.2,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      // Check for internal link references in content or metadata
      const hasLinks = /\[.*?\]\(\/.*?\)/.test(content) || /\binternal link/i.test(content);
      const hasLinkMeta = typeof meta.internalLinks !== "undefined"
        || typeof meta.linkSuggestions !== "undefined";
      if (content.length < 300) return 0.7; // Short content may not need internal links
      if (hasLinks) return 1;
      if (hasLinkMeta) return 0.8;
      // Check for URL patterns suggesting internal references
      const hasUrlRefs = /\b(read more|learn more|see also|related|check out)\b/i.test(content);
      return hasUrlRefs ? 0.5 : 0.3;
    },
  },
];

// ═══ PAID GROWTH ═══
// Verifies paid ad content: offer clarity, CTA strength, audience targeting, budget fit

const paidGrowthCriteria: CheckCriterion[] = [
  {
    name: "Offer clarity",
    weight: 0.3,
    evaluate: (content) => {
      const hasOffer = /\b(get|save|off|free trial|discount|bonus|deal|offer|bundle|package|starter|premium)\b/i.test(content);
      const hasPrice = /\$\d+|\b(free|percent|%) ?\s*(off|discount)\b/i.test(content);
      const hasUrgency = /\b(limited|today only|expires|deadline|last chance|hurry|ending soon)\b/i.test(content);
      let score = 0.2;
      if (hasOffer) score += 0.3;
      if (hasPrice) score += 0.3;
      if (hasUrgency) score += 0.2;
      return Math.min(1, score);
    },
  },
  {
    name: "CTA strength",
    weight: 0.25,
    evaluate: (content) => {
      const strongCtas = [/\bsign up\b/i, /\bbuy now\b/i, /\bget started\b/i, /\bclaim your\b/i, /\bstart free\b/i];
      const mediumCtas = [/\blearn more\b/i, /\bsee how\b/i, /\bdiscover\b/i, /\btry\b/i];
      const weakCtas = [/\bclick here\b/i, /\bcheck out\b/i];
      for (const p of strongCtas) {
        if (p.test(content)) return 1;
      }
      for (const p of mediumCtas) {
        if (p.test(content)) return 0.7;
      }
      for (const p of weakCtas) {
        if (p.test(content)) return 0.4;
      }
      return 0.2;
    },
  },
  {
    name: "Audience targeting check",
    weight: 0.25,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      // Check for audience specification
      const hasAudience = /\b(target|audience|demographic|segment|ideal|persona|ICP)\b/i.test(content);
      const hasAudienceMeta = typeof meta.targetAudience !== "undefined"
        || typeof meta.icp !== "undefined"
        || typeof meta.audienceSegment !== "undefined";
      // Check for platform-specific targeting
      const hasPlatformTarget = /\b(lookalike|custom audience|retarget|interest targeting)\b/i.test(content);
      let score = 0.2;
      if (hasAudience || hasAudienceMeta) score += 0.4;
      if (hasPlatformTarget) score += 0.4;
      return Math.min(1, score);
    },
  },
  {
    name: "Budget fit",
    weight: 0.2,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      // Check for budget awareness markers
      const hasBudgetRef = /\$\d+|\bbudget\b|\bcost\b|\bCPA\b|\bCPC\b|\bCPM\b|\bROAS\b|\bROI\b/i.test(content);
      const hasBudgetMeta = typeof meta.budget !== "undefined"
        || typeof meta.maxCpa !== "undefined"
        || typeof meta.targetRoas !== "undefined";
      if (hasBudgetMeta) return 1;
      if (hasBudgetRef) return 0.7;
      return 0.4; // No budget context — partial credit
    },
  },
];

// ═══ EMAIL ENGINE ═══
// Verifies email content: subject line, personalization, unsubscribe, preview text

const emailEngineCriteria: CheckCriterion[] = [
  {
    name: "Subject line length",
    weight: 0.3,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      // Extract subject line from content or metadata
      const subjectLine = (typeof meta.subjectLine === "string" ? meta.subjectLine : "")
        || content.match(/\bsubject[:\s]+(.+?)(?:\n|$)/i)?.[1]
        || "";
      if (subjectLine.length === 0) {
        // Use first line as proxy if no subject specified
        const firstLine = content.split("\n")[0]?.trim() ?? "";
        if (firstLine.length === 0) return 0;
        if (firstLine.length <= 50) return 0.9;
        if (firstLine.length <= 60) return 0.7;
        return 0.4;
      }
      // Ideal: 30-50 chars (shows well on mobile), max 60 for desktop
      if (subjectLine.length >= 30 && subjectLine.length <= 50) return 1;
      if (subjectLine.length > 50 && subjectLine.length <= 60) return 0.8;
      if (subjectLine.length < 30 && subjectLine.length >= 10) return 0.6;
      return 0.3;
    },
  },
  {
    name: "Personalization placeholder check",
    weight: 0.2,
    evaluate: (content) => {
      const hasPersonalization = /\{\{.*?\}\}|\{first_name\}|\{name\}|\{company\}|merge\s*tag/i.test(content);
      const hasDynamicContent = /\b(if|conditionally|segment|variant)\b.*\b(show|display|include)\b/i.test(content);
      if (hasPersonalization) return 1;
      if (hasDynamicContent) return 0.7;
      // No personalization — might be a broadcast, give partial credit
      return 0.4;
    },
  },
  {
    name: "Unsubscribe link",
    weight: 0.3,
    evaluate: (content) => {
      const hasUnsubscribe = /\b(unsubscribe|opt.out|manage preferences|email preferences|click here to unsubscribe)\b/i.test(content);
      const hasUnsubUrl = / unsubscribe\b.*\b(http|link|click|href)/i.test(content)
        || /\[unsubscribe\]\(.*?\)/i.test(content);
      if (hasUnsubUrl) return 1;
      if (hasUnsubscribe) return 0.8;
      return 0.1; // Missing unsubscribe — serious compliance issue
    },
  },
  {
    name: "Preview text",
    weight: 0.2,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      const hasPreviewText = typeof meta.previewText === "string" && (meta.previewText as string).length > 0
        || /\bpreview\s*text[:\s]+(.+?)(?:\n|$)/i.test(content)
        || /\bpreheader[:\s]+(.+?)(?:\n|$)/i.test(content);
      if (hasPreviewText) return 1;
      // No preview text — often hidden behind "View in browser" links
      const hasViewInBrowser = /\bview in browser\b|\bread online\b/i.test(content);
      return hasViewInBrowser ? 0.5 : 0.3;
    },
  },
];

// ═══ SALES MACHINE ═══
// Verifies outreach artifacts: ICP match, objection handling, urgency, CTA clarity

const salesMachineCriteria: CheckCriterion[] = [
  {
    name: "ICP match score",
    weight: 0.3,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      const hasIcpRef = typeof meta.icp !== "undefined" || typeof meta.targetPersona !== "undefined";
      const hasIcpContent = /\b(ICP|ideal customer|target persona|buyer profile|prospect)\b/i.test(content);
      const hasPainPoint = /\b(pain point|challenge|struggle|frustration|problem|need)\b/i.test(content);
      const hasRoleRef = /\b(CEO|CTO|VP|director|head of|manager|founder|decision.maker)\b/i.test(content);
      let score = 0.2;
      if (hasIcpRef || hasIcpContent) score += 0.3;
      if (hasPainPoint) score += 0.3;
      if (hasRoleRef) score += 0.2;
      return Math.min(1, score);
    },
  },
  {
    name: "Objection handling",
    weight: 0.25,
    evaluate: (content) => {
      const hasObjectionRef = /\b(objection|concern|hesitat|doubt|worry|what about|but what if)\b/i.test(content);
      const hasReassurance = /\b(however|that.s why|we understand|rest assured|guarantee|backed by|proven)\b/i.test(content);
      const hasSocialProof = /\b(case stud|testimonial|success stor|review|result|data shows)\b/i.test(content);
      let score = 0.2;
      if (hasObjectionRef) score += 0.3;
      if (hasReassurance) score += 0.3;
      if (hasSocialProof) score += 0.2;
      return Math.min(1, score);
    },
  },
  {
    name: "Urgency signal",
    weight: 0.2,
    evaluate: (content) => {
      const hasUrgency = /\b(limited|deadline|exclusive|today|now|closing|ending|last chance|don't wait|act now)\b/i.test(content);
      const hasScarcity = /\b(only \d+|spots? left|available|reservation|first come|limited time)\b/i.test(content);
      if (hasUrgency && hasScarcity) return 1;
      if (hasUrgency) return 0.7;
      if (hasScarcity) return 0.6;
      return 0.3;
    },
  },
  {
    name: "CTA clarity",
    weight: 0.25,
    evaluate: (content) => {
      const strongCtas = [/\bbook a (call|meeting|demo)\b/i, /\bschedule\b/i, /\b(let's chat|talk|connect|discuss)\b/i, /\breply\b/i];
      const mediumCtas = [/\blearn more\b/i, /\bsee how\b/i, /\bdiscover\b/i];
      for (const p of strongCtas) {
        if (p.test(content)) return 1;
      }
      for (const p of mediumCtas) {
        if (p.test(content)) return 0.6;
      }
      return 0.2;
    },
  },
];

// ═══ ENGAGEMENT HUB ═══
// Verifies engagement responses: tone match, relevance, question handling, escalation

const engagementHubCriteria: CheckCriterion[] = [
  {
    name: "Tone match",
    weight: 0.3,
    evaluate: (content, ctx) => {
      // Engagement should match the sentiment they're responding to
      const meta = ctx.metadata ?? {};
      const sentiment = typeof meta.sentiment === "string" ? meta.sentiment as string : "";
      // Professional tone markers
      const hasToneMarker = /\b(thank you|appreciate|understand|hear you|help|happy to|glad)\b/i.test(content);
      // Avoid overly casual or robotic
      const isNotRobotic = !/\b(I am a bot|automated response|do not reply)\b/i.test(content);
      // Avoid overly formal in social context
      const isNotStiff = !/\bpursuant\b|\bhereby\b|\bwhom it may concern\b/i.test(content);
      let score = 0.3;
      if (hasToneMarker) score += 0.3;
      if (isNotRobotic) score += 0.2;
      if (isNotStiff) score += 0.2;
      // Check sentiment-appropriateness
      if (sentiment === "negative" && /\b(apologize|sorry|understand frustration|make right)\b/i.test(content)) {
        score += 0.2;
      }
      return Math.min(1, score);
    },
  },
  {
    name: "Response relevance",
    weight: 0.25,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      // Check if response addresses the original mention/topic
      const originalContent = typeof meta.mentionContent === "string" ? meta.mentionContent as string : "";
      if (!originalContent) return 0.5; // No original context — partial credit
      // Check for keyword overlap between original and response
      const stopWords = new Set(["the", "a", "an", "is", "are", "was", "were", "be", "been", "to", "of", "in", "for", "on", "it", "this", "that", "and", "or", "but"]);
      const originalWords = new Set(
        originalContent.toLowerCase().split(/\s+/).filter((w: string) => !stopWords.has(w) && w.length > 3),
      );
      const responseWords = content.toLowerCase().split(/\s+/).filter((w) => !stopWords.has(w) && w.length > 3);
      const overlap = responseWords.filter((w: string) => originalWords.has(w)).length;
      const maxOverlap = Math.max(originalWords.size, 1);
      const relevance = overlap / maxOverlap;
      if (relevance >= 0.3) return 1;
      if (relevance >= 0.15) return 0.7;
      return 0.3;
    },
  },
  {
    name: "Question handling",
    weight: 0.25,
    evaluate: (content) => {
      // Check if the response addresses questions or provides helpful info
      const hasDirectAnswer = /\b(yes|no|absolutely|certainly|the answer is|here's how)\b/i.test(content);
      const hasResource = /\b(here's|check out|you can|visit|docs|help center|guide)\b/i.test(content);
      const asksClarifying = /\?\s*$/.test(content.trim()); // Ends with question
      if (hasDirectAnswer) return 1;
      if (hasResource) return 0.8;
      if (asksClarifying) return 0.7; // Clarifying question is good engagement
      return 0.4;
    },
  },
  {
    name: "Escalation trigger",
    weight: 0.2,
    evaluate: (content, ctx) => {
      const meta = ctx.metadata ?? {};
      const sentiment = typeof meta.sentiment === "string" ? meta.sentiment as string : "";
      // Negative mentions should include escalation path
      const hasEscalation = /\b(escalat|manager|supervisor|team|specialist|human|agent|DM us|direct message)\b/i.test(content);
      const hasContactInfo = /\b(support@|help@|contact|reach out|email|phone)\b/i.test(content);
      if (sentiment === "negative" || sentiment === "high") {
        // For negative sentiment, escalation is critical
        if (hasEscalation) return 1;
        if (hasContactInfo) return 0.7;
        return 0.2; // Negative without escalation — poor
      }
      // For neutral/positive, escalation is optional but good
      if (hasEscalation || hasContactInfo) return 0.8;
      return 0.6; // Fine without escalation for non-negative
    },
  },
];

// ═══ ANALYTICS ═══
// Verifies analytics output: metric clarity, insight depth, actionability, timeframe specificity

const analyticsCriteria: CheckCriterion[] = [
  {
    name: "Metric clarity",
    weight: 0.3,
    evaluate: (content) => {
      // Check for specific numeric metrics
      const hasNumeric = /\d+(\.\d+)?%|\$\d+|\d+[KkMmBb]|\b\d+\s*(impressions|views|clicks|conversions|leads|CTR|CPC|CPA|ROAS)\b/i.test(content);
      // Check for labeled metrics
      const hasLabels = /\b(KPI|metric|rate|ratio|score|index|benchmark)\b/i.test(content);
      let score = 0.2;
      if (hasNumeric) score += 0.4;
      if (hasLabels) score += 0.3;
      return Math.min(1, score);
    },
  },
  {
    name: "Insight depth",
    weight: 0.25,
    evaluate: (content) => {
      // Deep insights go beyond surface-level reporting
      const hasComparison = /\b(vs\.?|compared to|versus|over last|year.over.year|YoY|MoM|week.over.week)\b/i.test(content);
      const hasTrend = /\b(trend|pattern|increase|decrease|growth|decline|spike|plateau|trajectory)\b/i.test(content);
      const hasRootCause = /\b(because|driven by|caused by|due to|correlates with|attributed to|likely because)\b/i.test(content);
      let score = 0.2;
      if (hasComparison) score += 0.3;
      if (hasTrend) score += 0.3;
      if (hasRootCause) score += 0.3;
      return Math.min(1, score);
    },
  },
  {
    name: "Actionability",
    weight: 0.25,
    evaluate: (content) => {
      const hasRecommendation = /\b(recommend|suggest|should|could|try|consider|propose|next step|action item)\b/i.test(content);
      const hasPriority = /\b(priority|urgent|critical|important|high impact|low hanging|quick win)\b/i.test(content);
      const hasImpact = /\b(projected|estimated|potential|expected ROI|impact)\b/i.test(content);
      let score = 0.2;
      if (hasRecommendation) score += 0.3;
      if (hasPriority) score += 0.3;
      if (hasImpact) score += 0.2;
      return Math.min(1, score);
    },
  },
  {
    name: "Timeframe specificity",
    weight: 0.2,
    evaluate: (content) => {
      const hasTimeframe = /\b(last \d+|past \d+|over the \w+ \d+|Q[1-4]|quarter|month|week|year|24.?hours|7.?days|30.?days)\b/i.test(content);
      const hasDateRange = /\b(from|between|starting|ending|since|as of|through)\s+\w+\s+\d/i.test(content);
      const hasSpecificPeriod = /\b(YTD|MTD|WTD|hoy|this month|this week|this quarter)\b/i.test(content);
      if (hasTimeframe && (hasDateRange || hasSpecificPeriod)) return 1;
      if (hasTimeframe) return 0.7;
      if (hasSpecificPeriod) return 0.5;
      return 0.2;
    },
  },
];

// ═══ CRO LAB ═══
// Verifies CRO hypotheses: hypothesis clarity, test scope, metric selection, statistical awareness

const croLabCriteria: CheckCriterion[] = [
  {
    name: "Hypothesis clarity",
    weight: 0.3,
    evaluate: (content) => {
      // Good hypothesis: If [change], then [expected outcome], because [reason]
      const hasIfThen = /\bif\b.*\bthen\b|\bif\s+we\b.*\bwill\b/i.test(content);
      const hasBecause = /\bbecause\b|\bexpect\b|\bshould\b.*\bimprove\b/i.test(content);
      const hasVariable = /\b(variant|control|challenger|variation|test version|original)\b/i.test(content)
        || /\b(A|B|version)\s*\d\b/i.test(content);
      let score = 0.2;
      if (hasIfThen) score += 0.4;
      if (hasBecause) score += 0.2;
      if (hasVariable) score += 0.2;
      return Math.min(1, score);
    },
  },
  {
    name: "Test scope",
    weight: 0.25,
    evaluate: (content) => {
      // Clear scope: what page, what element, what traffic allocation
      const hasPageRef = /\b(homepage|landing page|checkout|product page|signup|pricing|cart|form)\b/i.test(content);
      const hasElementRef = /\b(headline|button|CTA|image|copy|layout|color|form field|hero section|navigation)\b/i.test(content);
      const hasTrafficRef = /\b(traffic|visitors|sample|split|allocation|50.?50|80.?20)\b/i.test(content);
      let score = 0.2;
      if (hasPageRef) score += 0.3;
      if (hasElementRef) score += 0.3;
      if (hasTrafficRef) score += 0.2;
      return Math.min(1, score);
    },
  },
  {
    name: "Metric selection",
    weight: 0.25,
    evaluate: (content) => {
      const hasConversionMetric = /\b(conversion rate|CVR|click.through|CTR|sign.up rate|purchase rate|form completion)\b/i.test(content);
      const hasRevenueMetric = /\b(revenue|AOV|order value|LTV|CPA|ROAS|profit)\b/i.test(content);
      const hasEngagementMetric = /\b(bounce rate|time on page|scroll depth|engagement rate|session duration)\b/i.test(content);
      let score = 0.2;
      if (hasConversionMetric) score += 0.35;
      if (hasRevenueMetric) score += 0.25;
      if (hasEngagementMetric) score += 0.2;
      return Math.min(1, score);
    },
  },
  {
    name: "Statistical significance awareness",
    weight: 0.2,
    evaluate: (content) => {
      const hasSigRef = /\b(statistical(ly)? significance|confidence level|p.value|95.%|99.%|significance)\b/i.test(content);
      const hasSampleSize = /\b(sample size|min.+sample|minimum traffic|visitors needed|power analysis)\b/i.test(content);
      const hasDuration = /\b(test duration|run for|days|weeks|testing period)\b/i.test(content);
      if (hasSigRef) return 1;
      if (hasSampleSize && hasDuration) return 0.8;
      if (hasSampleSize || hasDuration) return 0.5;
      return 0.2;
    },
  },
];

// ═══ GROWTH & RETENTION ═══
// Verifies retention artifacts: churn signals, retention levers, lifecycle fit, personalization

const growthRetentionCriteria: CheckCriterion[] = [
  {
    name: "Churn signal identification",
    weight: 0.3,
    evaluate: (content) => {
      const hasChurnMarker = /\b(churn|attrition|cancel|downgrade|decrease|drop.off|decline|disengage|inactive)\b/i.test(content);
      const hasEarlyWarning = /\b(early warning|at.risk|warning sign|predict|likelihood|score|flag)\b/i.test(content);
      const hasBehavioral = /\b(login frequency|usage decline|support ticket|feature adoption|engagement drop)\b/i.test(content);
      let score = 0.1;
      if (hasChurnMarker) score += 0.3;
      if (hasEarlyWarning) score += 0.35;
      if (hasBehavioral) score += 0.25;
      return Math.min(1, score);
    },
  },
  {
    name: "Retention lever check",
    weight: 0.25,
    evaluate: (content) => {
      const hasOnboarding = /\b(onboard|welcome|setup|first.value|aha moment|activation|quick win)\b/i.test(content);
      const hasReEngagement = /\b(re-?engage|win.back|bring back|nurture|drip|follow.up|check.in)\b/i.test(content);
      const hasLoyalty = /\b(loyalty|reward|milestone|anniversary|celebrat|exclusive|VIP)\b/i.test(content);
      let score = 0.15;
      if (hasOnboarding) score += 0.3;
      if (hasReEngagement) score += 0.3;
      if (hasLoyalty) score += 0.25;
      return Math.min(1, score);
    },
  },
  {
    name: "Lifecycle stage fit",
    weight: 0.25,
    evaluate: (content) => {
      const stages = ["onboarding", "activation", "engagement", "retention", "churn", "advocacy", "expansion", "renewal"];
      const mentioned = stages.filter((s) => new RegExp(`\\b${s}\\b`, "i").test(content));
      if (mentioned.length >= 2) return 1;
      if (mentioned.length === 1) return 0.6;
      // Check for related terms
      const hasStageRef = /\b(introductory|early stage|mature|long.term|lapsed|dormant|referred)\b/i.test(content);
      return hasStageRef ? 0.4 : 0.2;
    },
  },
  {
    name: "Personalization depth",
    weight: 0.2,
    evaluate: (content) => {
      const hasDynamicContent = /\{\{.*?\}\}|\{first_name\}|\{name\}|\{company\}|merge tag/i.test(content);
      const hasSegmentRef = /\b(segment|cohort|cohort|group|audience|tier|plan)\b/i.test(content);
      const hasBehavioralRef = /\b(based on|depending on|triggered by|action|behavior|activity|event)\b/i.test(content);
      let score = 0.2;
      if (hasDynamicContent) score += 0.35;
      if (hasSegmentRef) score += 0.25;
      if (hasBehavioralRef) score += 0.2;
      return Math.min(1, score);
    },
  },
];

// ═══ GENERIC FALLBACK ═══
// For pods without explicit criteria, use a lightweight heuristic

const genericCriteria: CheckCriterion[] = [
  {
    name: "Content not empty",
    weight: 0.3,
    evaluate: (content) => (content.trim().length > 0 ? 1 : 0),
  },
  {
    name: "Reasonable length",
    weight: 0.3,
    evaluate: (content) => {
      if (content.length < 10) return 0.2;
      if (content.length > 50000) return 0.5; // Suspiciously long
      return 1;
    },
  },
  {
    name: "No placeholder text",
    weight: 0.4,
    evaluate: (content) => {
      const placeholders = [/\[TODO\]/i, /\[INSERT\b/i, /\[PLACEHOLDER\]/i, /\bLOREM IPSUM\b/i];
      const found = placeholders.filter((p) => p.test(content)).length;
      return found === 0 ? 1 : found === 1 ? 0.3 : 0;
    },
  },
];

// ═══ CRITERIA LOOKUP ═══

const POD_CRITERIA: Record<string, CheckCriterion[]> = {
  contentFactory: contentFactoryCriteria,
  strategyBrain: strategyBrainCriteria,
  complianceGuard: complianceGuardCriteria,
  distribution: distributionCriteria,
  imageStudio: imageStudioCriteria,
  seoEngine: seoEngineCriteria,
  paidGrowth: paidGrowthCriteria,
  emailEngine: emailEngineCriteria,
  salesMachine: salesMachineCriteria,
  engagementHub: engagementHubCriteria,
  analytics: analyticsCriteria,
  croLab: croLabCriteria,
  growthRetention: growthRetentionCriteria,
};

export function getCriteriaForPod(podName: string): CheckCriterion[] {
  return POD_CRITERIA[podName] ?? genericCriteria;
}

// ═══ EVALUATE SELF-CHECK ═══

export function evaluateSelfCheck(
  podName: string,
  content: string,
  platform?: string,
  metadata?: Record<string, unknown>,
): SelfCheckResult {
  const criteria = getCriteriaForPod(podName);
  const context: SelfCheckContext = { platform, content, metadata };

  const criteriaResults: CriterionResult[] = criteria.map((c) => {
    const rawScore = c.evaluate(content, context);
    const score = Math.max(0, Math.min(1, rawScore));
    return {
      name: c.name,
      weight: c.weight,
      score,
      details: formatDetail(c.name, score),
    };
  });

  const totalScore = criteriaResults.reduce((sum, r) => sum + r.score * r.weight, 0);
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const normalizedScore = totalWeight > 0 ? totalScore / totalWeight : 0;

  return {
    podName,
    totalScore: Math.round(normalizedScore * 1000) / 1000,
    criteria: criteriaResults,
    passed: normalizedScore >= PASS_THRESHOLD,
    passedAt: Date.now(),
  };
}

function formatDetail(name: string, score: number): string {
  if (score >= 0.8) return `${name}: strong`;
  if (score >= 0.5) return `${name}: needs improvement`;
  return `${name}: failing`;
}

// ═══ CROSS-POD REVIEWER ASSIGNMENT ═══
// Reviewers are chosen based on domain expertise relevance.
// The reviewer evaluates using THEIR OWN criteria (not the producer's),
// so contentFactory output reviewed by strategyBrain uses strategyBrain criteria.

export const CROSS_POD_REVIEWERS: Record<string, string> = {
  contentFactory: "strategyBrain",       // Strategy reviews content for strategic alignment
  strategyBrain: "complianceGuard",      // Compliance reviews strategy for regulatory risk
  complianceGuard: "strategyBrain",      // Strategy reviews compliance for business context
  distribution: "complianceGuard",       // Compliance reviews distribution for brand safety
  imageStudio: "contentFactory",         // Content reviews images for messaging consistency
  seoEngine: "analytics",               // Analytics reviews SEO for data-driven validation
  paidGrowth: "strategyBrain",          // Strategy reviews paid spend for ROI alignment
  emailEngine: "contentFactory",        // Content reviews emails for messaging quality
  salesMachine: "engagementHub",        // Engagement reviews outreach for tone/appropriateness
  engagementHub: "complianceGuard",      // Compliance reviews engagement for brand safety
  analytics: "strategyBrain",           // Strategy reviews analytics for strategic relevance
  foundationLayer: "strategyBrain",      // Strategy reviews foundation artifacts
  croLab: "analytics",                  // Analytics reviews CRO for statistical rigor
  growthRetention: "analytics",         // Analytics reviews retention for data-driven insights
};

export function getCrossPodReviewer(podName: string): string {
  return CROSS_POD_REVIEWERS[podName] ?? "strategyBrain";
}