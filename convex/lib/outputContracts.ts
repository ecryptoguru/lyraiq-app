import { z } from "zod";

export const AwarenessLevel = z.enum([
  "UNAWARE",
  "PROBLEM_AWARE",
  "SOLUTION_AWARE",
  "PRODUCT_AWARE",
  "MOST_AWARE",
]);

export type AwarenessLevel = z.infer<typeof AwarenessLevel>;

export const EmotionTone = z.enum([
  "curiosity",
  "fear",
  "frustration",
  "desire",
  "urgency",
  "hope",
  "confidence",
  "relief",
  "belonging",
  "achievement",
]);

export type EmotionTone = z.infer<typeof EmotionTone>;

export const HookType = z.enum([
  "curiosity",
  "specificity",
  "proof",
  "urgency",
  "contrarian",
  "mechanism",
  "identity",
]);

export type HookType = z.infer<typeof HookType>;

export const ContentFactoryOutput = z.object({
  draft: z.string(),
  metadata: z.object({
    awareness_level: AwarenessLevel,
    dominant_emotion: z.string(),
    voice_score: z.number().min(0).max(1),
    hook_type: HookType,
    mechanism_used: z.string().optional(),
    objections_addressed: z.array(z.string()).optional(),
  }),
});

export type ContentFactoryOutput = z.infer<typeof ContentFactoryOutput>;

export const ComplianceVerdict = z.enum(["PASS", "FLAG", "BLOCK"]);

export const ComplianceOutput = z.object({
  verdict: ComplianceVerdict,
  citations: z.array(z.string()),
  voice_score: z.number().min(0).max(1),
  claim_verifications: z.array(z.object({
    claim: z.string(),
    verified: z.boolean(),
    source: z.string().optional(),
  })),
  generic_patterns: z.array(z.string()),
});

export type ComplianceOutput = z.infer<typeof ComplianceOutput>;

export const AvatarOutput = z.object({
  primary_avatar: z.string(),
  pains: z.array(z.string()),
  desires: z.array(z.string()),
  failed_solutions: z.array(z.string()),
  emotional_drivers: z.array(z.string()),
  hidden_motivations: z.array(z.string()),
  decision_context: z.string(),
});

export type AvatarOutput = z.infer<typeof AvatarOutput>;

export const OfferOutput = z.object({
  offer_angles: z.array(z.object({
    angle: z.string(),
    outcome: z.string(),
    specificity: z.string(),
  })),
  dominant_offer: z.string(),
  why_this_why_now: z.string(),
  risk_reversal: z.string(),
});

export type OfferOutput = z.infer<typeof OfferOutput>;

export const AwarenessMapOutput = z.object({
  awareness_level: AwarenessLevel,
  messaging_rules: z.array(z.string()),
  what_you_can_say: z.array(z.string()),
  what_you_must_not_say: z.array(z.string()),
  angle_direction: z.string(),
  cta_strength: z.enum(["weak", "medium", "medium_strong", "strong", "very_strong"]),
});

export type AwarenessMapOutput = z.infer<typeof AwarenessMapOutput>;

export const MechanismOutput = z.object({
  failed_method: z.string(),
  new_mechanism: z.string(),
  mechanism_name: z.string(),
  why_it_works: z.string(),
});

export type MechanismOutput = z.infer<typeof MechanismOutput>;

export const ObjectionMapOutput = z.object({
  objections: z.array(z.object({
    objection: z.string(),
    category: z.enum(["price", "time", "trust", "complexity", "past_failures"]),
    logic_rebuttal: z.string(),
    proof_rebuttal: z.string(),
    emotion_rebuttal: z.string(),
  })),
});

export type ObjectionMapOutput = z.infer<typeof ObjectionMapOutput>;

export const HeadlineSetOutput = z.object({
  headlines: z.array(z.object({
    text: z.string(),
    type: z.enum(["curiosity", "specificity", "proof", "urgency", "contrarian", "mechanism", "identity"]),
    rationale: z.string(),
  })),
});

export type HeadlineSetOutput = z.infer<typeof HeadlineSetOutput>;

export const AngleSetOutput = z.object({
  angles: z.array(z.object({
    angle: z.string(),
    type: z.enum(["pain", "desire", "proof", "identity", "contrarian", "urgency"]),
    hook: z.string(),
    cta: z.string(),
  })),
});

export type AngleSetOutput = z.infer<typeof AngleSetOutput>;

export const CampaignDiagnosisOutput = z.object({
  root_cause: z.string(),
  root_layer: z.enum(["offer", "audience", "creative", "funnel", "sales"]),
  confidence: z.number().min(0).max(1),
  prioritized_fixes: z.array(z.object({
    fix: z.string(),
    layer: z.enum(["offer", "audience", "creative", "funnel", "sales"]),
    impact: z.enum(["high", "medium", "low"]),
    effort: z.enum(["quick", "moderate", "significant"]),
  })),
  supporting_data: z.any(),
});

export type CampaignDiagnosisOutput = z.infer<typeof CampaignDiagnosisOutput>;

export const GeoStrategyOutput = z.object({
  ai_citation_status: z.object({
    cited_by_chatgpt: z.boolean(),
    cited_by_perplexity: z.boolean(),
    cited_by_google_aio: z.boolean(),
    citation_count: z.number(),
  }),
  content_extractability_score: z.number().min(0).max(1),
  llms_txt_generated: z.boolean(),
  platform_strategies: z.object({
    chatgpt: z.array(z.string()),
    perplexity: z.array(z.string()),
    google_aio: z.array(z.string()),
  }),
  crawler_config: z.record(z.string(), z.object({
    allowed: z.boolean(),
    rate_limit: z.string().optional(),
    paths: z.array(z.string()),
  })),
});

export type GeoStrategyOutput = z.infer<typeof GeoStrategyOutput>;

export const CancelFlowOutput = z.object({
  cancel_reason: z.string(),
  save_offer: z.object({
    type: z.enum(["discount", "pause", "feature_access", "comparison", "free_month", "custom"]),
    description: z.string(),
    why_it_works: z.string(),
  }),
  retention_probability: z.number().min(0).max(1),
});

export type CancelFlowOutput = z.infer<typeof CancelFlowOutput>;

export const HealthScoreOutput = z.object({
  score: z.number().min(0).max(100),
  status: z.enum(["healthy", "at_risk", "critical"]),
  signals: z.array(z.object({
    signal: z.string(),
    weight: z.number(),
    value: z.union([z.number(), z.boolean()]),
  })),
  recommended_actions: z.array(z.string()),
});

export type HealthScoreOutput = z.infer<typeof HealthScoreOutput>;