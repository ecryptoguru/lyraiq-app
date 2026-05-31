export interface SkillManifestEntry {
  triggers: string[];
  upstream: string[];
  outputs: string[];
  description: string;
  category: "strategy" | "creative" | "quality" | "distribution" | "research" | "sales";
}

export const SKILL_MANIFEST: Record<string, SkillManifestEntry> = {
  strategyBrain: {
    triggers: [
      "strategy", "position", "ICP", "avatar", "audience", "funnel", "plan",
      "campaign", "launch", "market research", "buyer persona", "ideal customer",
      "value proposition", "differentiation", "competitive analysis",
    ],
    upstream: ["brandContext"],
    outputs: ["avatar", "offer", "awareness_map", "mechanism", "objection_map", "campaign_brief"],
    description: "Strategic planning: ICP profiling, positioning, funnel architecture, mechanism building",
    category: "strategy",
  },

  contentFactory: {
    triggers: [
      "write", "draft", "create post", "content", "copy", "blog", "social",
      "article", "email copy", "headline", "repurpose", "LinkedIn post",
      "tweet", "Instagram caption", "newsletter",
    ],
    upstream: ["brandContext", "awareness_map"],
    outputs: ["contentDraft", "headline_set", "angle_set"],
    description: "Content production: copywriting, social posts, blogs, emails, repurposing",
    category: "creative",
  },

  complianceGuard: {
    triggers: [
      "check", "review", "compliance", "legal", "flag", "regulation",
      "SEBI", "GDPR", "DPDP", "CCPA", "FTC", "approve", "moderate",
    ],
    upstream: ["contentDraft"],
    outputs: ["complianceVerdict"],
    description: "Regulatory enforcement: compliance checks, brand voice, claim verification",
    category: "quality",
  },

  imageStudio: {
    triggers: [
      "image", "visual", "creative", "graphic", "thumbnail", "ad creative",
      "generate image", "visual content", "photo",
    ],
    upstream: ["brandContext"],
    outputs: ["imageAsset", "creative_concept"],
    description: "Visual content: image generation, creative briefs, video scripts, ad visuals",
    category: "creative",
  },

  distribution: {
    triggers: [
      "publish", "schedule", "post", "distribute", "share", "send",
      "push live", "deploy content",
    ],
    upstream: ["contentDraft", "complianceVerdict"],
    outputs: ["publishedPost"],
    description: "Content distribution: scheduling, publishing, cross-posting, jitter timing",
    category: "distribution",
  },

  seoEngine: {
    triggers: [
      "SEO", "keyword", "ranking", "organic", "search", "AEO", "GEO",
      "schema", "crawl", "indexing", "backlink", "AI search", "Perplexity",
      "ChatGPT optimization", "llms.txt",
    ],
    upstream: ["brandContext"],
    outputs: ["keywordMap", "seoAudit", "geoStrategy"],
    description: "Organic discovery: keyword research, technical SEO, AEO/GEO, schema markup",
    category: "research",
  },

  paidGrowth: {
    triggers: [
      "ads", "paid", "campaign", "CPC", "ROAS", "ad budget", "meta ads",
      "google ads", "LinkedIn ads", "paid acquisition", "ad creative",
      "funnel", "conversion path",
    ],
    upstream: ["avatar", "offer", "awareness_map", "mechanism"],
    outputs: ["adCampaign", "funnel_path"],
    description: "Paid acquisition: ad creation, audience targeting, funnel optimization",
    category: "sales",
  },

  emailEngine: {
    triggers: [
      "email", "sequence", "nurture", "drip", "newsletter", "onboarding email",
      "cold email", "email campaign", "lifecycle",
    ],
    upstream: ["avatar", "offer"],
    outputs: ["emailSequence"],
    description: "Email marketing: sequences, nurture flows, personalization, A/B testing",
    category: "creative",
  },

  salesMachine: {
    triggers: [
      "lead", "outreach", "cold email", "demo", "CRM", "pipeline",
      "qualify", "prospect", "deal", "partner", "affiliate",
    ],
    upstream: ["avatar", "offer"],
    outputs: ["qualifiedLead"],
    description: "Sales operations: lead qualification, cold outreach, CRM updates, partner research",
    category: "sales",
  },

  engagementHub: {
    triggers: [
      "mention", "reply", "comment", "DM", "engage", "respond",
      "community", "social listening", "interaction",
    ],
    upstream: ["brandContext"],
    outputs: ["replyDraft"],
    description: "Social engagement: mentions monitoring, reply drafting, community management",
    category: "distribution",
  },

  analytics: {
    triggers: [
      "analytics", "metrics", "performance", "cost", "ROI", "report",
      "dashboard", "diagnose", "debug campaign",
    ],
    upstream: [],
    outputs: [],
    description: "Read-only analytics: metric aggregation, cost tracking, campaign diagnosis",
    category: "research",
  },

  foundationLayer: {
    triggers: [
      "VOC", "voice of customer", "proof", "offer extraction", "sophistication",
      "competitor tracking", "research", "market intelligence",
    ],
    upstream: ["brandContext"],
    outputs: [],
    description: "Foundation research: VOC mining, proof harvesting, sophistication analysis, competitor tracking",
    category: "research",
  },

  croLab: {
    triggers: [
      "conversion", "CRO", "optimize", "landing page", "A/B test",
      "form", "popup", "cart abandonment",
    ],
    upstream: ["brandContext"],
    outputs: [],
    description: "Conversion optimization: landing pages, forms, popups, cart recovery, A/B testing",
    category: "strategy",
  },

  growthRetention: {
    triggers: [
      "retention", "churn", "win-back", "onboarding", "referral",
      "loyalty", "cancel", "dunning", "health score",
    ],
    upstream: ["brandContext"],
    outputs: [],
    description: "Growth & retention: onboarding flows, referrals, loyalty, churn prevention, dunning",
    category: "sales",
  },

  notifications: {
    triggers: [
      "notify", "alert", "telegram", "message", "daily summary",
      "approval notification",
    ],
    upstream: [],
    outputs: [],
    description: "Notifications: Telegram alerts, approval requests, daily summaries, incident alerts",
    category: "distribution",
  },
};

export function findMatchingPods(query: string): string[] {
  const normalizedQuery = query.toLowerCase();
  const matches: { podName: string; score: number }[] = [];

  for (const [podName, entry] of Object.entries(SKILL_MANIFEST)) {
    let score = 0;
    for (const trigger of entry.triggers) {
      if (normalizedQuery.includes(trigger.toLowerCase())) {
        score += trigger.split(" ").length;
      }
    }
    if (score > 0) {
      matches.push({ podName, score });
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.map((m) => m.podName);
}

export function getPodEntry(podName: string): SkillManifestEntry | undefined {
  return SKILL_MANIFEST[podName];
}

export function getUpstreamProducers(podName: string): string[] {
  const entry = SKILL_MANIFEST[podName];
  if (!entry) return [];
  const producers = new Set<string>();
  for (const artifactType of entry.upstream) {
    const producer = getProducerForArtifact(artifactType);
    if (producer && producer !== podName) {
      producers.add(producer);
    }
  }
  return Array.from(producers);
}

function getProducerForArtifact(artifactType: string): string | undefined {
  const mapping: Record<string, string> = {
    avatar: "strategyBrain",
    offer: "strategyBrain",
    awareness_map: "strategyBrain",
    mechanism: "strategyBrain",
    objection_map: "strategyBrain",
    campaign_brief: "strategyBrain",
    contentDraft: "contentFactory",
    complianceVerdict: "complianceGuard",
    imageAsset: "imageStudio",
    publishedPost: "distribution",
    replyDraft: "engagementHub",
    qualifiedLead: "salesMachine",
    emailSequence: "emailEngine",
    adCampaign: "paidGrowth",
    funnel_path: "paidGrowth",
    keywordMap: "seoEngine",
    seoAudit: "seoEngine",
    geoStrategy: "seoEngine",
  };
  return mapping[artifactType];
}