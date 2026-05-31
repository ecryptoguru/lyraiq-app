export const GLOBAL_AVOIDS = [
  "inventing customer quotes or testimonials",
  "fabricating statistics or data points",
  "making guaranteed income or ROI claims",
  "using deceptive urgency ('Only 3 left!' when false)",
  "targeting vulnerable populations",
  "making before/after claims without substantiation",
  "disregarding platform-specific ad policies",
  "using generic AI phrasing: leverage, unlock, revolutionary, game-changing, cutting-edge, disruptive, innovate, empower, transform, seamless, next-gen, world-class, best-in-class",
  "creating content without brand context loaded first",
  "bypassing compliance checks under any circumstance",
  "exceeding daily volume caps per platform",
  "posting outside active hours (8AM-10PM IST)",
  "skipping jitter scheduling on any post",
];

export const POD_AVOIDS: Record<string, string[]> = {
  contentFactory: [
    "selling to UNAWARE audiences (use education instead)",
    "over-explaining to PRODUCT_AWARE audiences",
    "using the same hook structure twice within 7 days",
    "writing without awareness_level specified",
    "creating content without objections addressed",
    "ignoring the mechanism from strategy artifacts",
    "producing more than 2 CTAs per piece",
  ],

  complianceGuard: [
    "skipping any active compliance template",
    "assuming compliance without checking",
    "overriding a BLOCK verdict for any reason",
    "approving content with unverified claims",
    "ignoring platform-specific advertising policies",
  ],

  strategyBrain: [
    "creating strategy without completed brand context",
    "using vague demographics instead of specific avatar profiles",
    "assuming awareness level without classification",
    "skipping mechanism naming",
    "producing strategy without objection mapping",
  ],

  seoEngine: [
    "keyword stuffing",
    "creating thin content pages",
    "ignoring search intent classification",
    "duplicating content across pages",
    "using outdated schema markup types",
  ],

  paidGrowth: [
    "launching ads without completed avatar and offer",
    "using the same angle across all ad sets",
    "ignoring awareness level in ad copy",
    "creating ads without scroll-stopping hooks",
    "targeting too broadly without ICP definition",
  ],

  emailEngine: [
    "sending without unsubscribe link",
    "using purchased email lists",
    "ignoring TCPA compliance for SMS",
    "sending more than 3 emails per day per contact",
    "not honoring unsubscribe within 24 hours",
  ],

  salesMachine: [
    "cold outreach without avatar matching",
    "generic sales pitches (must use mechanism)",
    "contacting outside business hours",
    "ignoring lead score thresholds",
    "sending more than 3 follow-ups without response",
  ],

  engagementHub: [
    "auto-liking every mention (target 60-80%)",
    "responding to every reply with same template",
    "following back in batches larger than 7",
    "engaging with negative sentiment without escalation",
  ],

  distribution: [
    "posting at exact minute marks (always add jitter)",
    "exceeding daily platform caps",
    "cross-posting identical content without adaptation",
    "scheduling outside active hours",
    "publishing without compliance PASS verdict",
  ],

  imageStudio: [
    "generating images without brand context",
    "using images that don't match awareness level",
    "creating visuals that contradict brand voice DOs",
    "ignoring platform-specific image dimensions",
  ],

  growthRetention: [
    "offering the same discount to all cancel reasons",
    "sending dunning emails during odd hours",
    "ignoring health score thresholds for intervention",
    "using guilt-tripping language in cancel flows",
  ],
};

export function getAvoidList(podName: string): string[] {
  return [...GLOBAL_AVOIDS, ...(POD_AVOIDS[podName] ?? [])];
}

export function formatAvoidsForPrompt(podName: string): string {
  const avoids = getAvoidList(podName);
  return avoids
    .map((a, i) => `${i + 1}. ${a}`)
    .join("\n");
}