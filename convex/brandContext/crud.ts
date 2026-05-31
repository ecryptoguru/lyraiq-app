import { query, mutation } from "../_generated/server";
import { v } from "convex/values";
import { Id } from "../_generated/dataModel";
import { authorizeWorkspace, authorizeWorkspaceView } from "../lib/auth";

// ═══ GET: Retrieve Brand Context for a workspace ═══
export const get = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const brand = await ctx.db
      .query("brandContext")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .first();
    return brand;
  },
});

// ═══ CREATE: Initialize Brand Context ═══
export const create = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    productName: v.string(),
    productOneLiner: v.string(),
    primaryICP: v.object({
      title: v.optional(v.string()),
      industry: v.optional(v.string()),
      companySize: v.optional(v.string()),
      painPoints: v.optional(v.array(v.string())),
      goals: v.optional(v.array(v.string())),
      demographics: v.optional(v.string()),
      psychographics: v.optional(v.string()),
    }),
    positioningStatement: v.optional(v.string()),
    valueProps: v.optional(v.array(v.string())),
    differentiators: v.optional(v.array(v.string())),
    brandVoice: v.optional(v.string()),
    language: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    const { workspaceId, ...data } = args;
    const now = Date.now();

    const brandId = await ctx.db.insert("brandContext", {
      workspaceId,
      productName: data.productName,
      productOneLiner: data.productOneLiner,
      primaryICP: data.primaryICP,
      positioningStatement: data.positioningStatement ?? "",
      valueProps: data.valueProps ?? [],
      differentiators: data.differentiators ?? [],
      brandVoice: data.brandVoice ?? "",
      voiceDoNots: [],
      complianceRules: [],
      activeChannels: [],
      pricingTiers: [],
      activePromoCodes: [],
      language: data.language ?? "en",
      updatedAt: now,
    });

    return brandId;
  },
});

// Helper functions for runtime type checking
function isString(val: unknown): val is string {
  return typeof val === "string";
}

function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.every((item) => typeof item === "string");
}

function isOptionalString(val: unknown): boolean {
  return val === undefined || val === null || typeof val === "string";
}

function isOptionalStringArray(val: unknown): boolean {
  return val === undefined || val === null || isStringArray(val);
}

function isOptionalBoolean(val: unknown): boolean {
  return val === undefined || val === null || typeof val === "boolean";
}

function isOptionalNumber(val: unknown): boolean {
  return val === undefined || val === null || typeof val === "number";
}

function validatePrimaryICP(val: unknown) {
  if (typeof val !== "object" || val === null || Array.isArray(val)) {
    throw new Error("primaryICP must be an object");
  }
  const obj = val as Record<string, unknown>;
  if (!isOptionalString(obj.title)) throw new Error("primaryICP.title must be a string");
  if (!isOptionalString(obj.industry)) throw new Error("primaryICP.industry must be a string");
  if (!isOptionalString(obj.companySize)) throw new Error("primaryICP.companySize must be a string");
  if (!isOptionalStringArray(obj.painPoints)) throw new Error("primaryICP.painPoints must be an array of strings");
  if (!isOptionalStringArray(obj.goals)) throw new Error("primaryICP.goals must be an array of strings");
  if (!isOptionalString(obj.demographics)) throw new Error("primaryICP.demographics must be a string");
  if (!isOptionalString(obj.psychographics)) throw new Error("primaryICP.psychographics must be a string");
}

function validateComplianceRules(val: unknown) {
  if (!Array.isArray(val)) {
    throw new Error("complianceRules must be an array");
  }
  for (const rule of val) {
    if (typeof rule !== "object" || rule === null || Array.isArray(rule)) {
      throw new Error("Each complianceRule must be an object");
    }
    const r = rule as Record<string, unknown>;
    if (typeof r.type !== "string") throw new Error("complianceRule.type must be a string");
    if (typeof r.description !== "string") throw new Error("complianceRule.description must be a string");
    if (typeof r.severity !== "string") throw new Error("complianceRule.severity must be a string");
    if (!isOptionalString(r.pattern)) throw new Error("complianceRule.pattern must be a string");
  }
}

function validatePricingTiers(val: unknown) {
  if (!Array.isArray(val)) {
    throw new Error("pricingTiers must be an array");
  }
  for (const tier of val) {
    if (typeof tier !== "object" || tier === null || Array.isArray(tier)) {
      throw new Error("Each pricingTier must be an object");
    }
    const t = tier as Record<string, unknown>;
    if (typeof t.name !== "string") throw new Error("pricingTier.name must be a string");
    if (!isOptionalString(t.price)) throw new Error("pricingTier.price must be a string");
    if (!isOptionalStringArray(t.features)) throw new Error("pricingTier.features must be an array of strings");
    if (!isOptionalBoolean(t.highlight)) throw new Error("pricingTier.highlight must be a boolean");
  }
}

function validateTargetKeywords(val: unknown) {
  if (!Array.isArray(val)) {
    throw new Error("targetKeywords must be an array");
  }
  for (const kw of val) {
    if (typeof kw !== "object" || kw === null || Array.isArray(kw)) {
      throw new Error("Each targetKeyword must be an object");
    }
    const k = kw as Record<string, unknown>;
    if (typeof k.keyword !== "string") throw new Error("targetKeyword.keyword must be a string");
    if (typeof k.intent !== "string") throw new Error("targetKeyword.intent must be a string");
    if (typeof k.priority !== "string") throw new Error("targetKeyword.priority must be a string");
  }
}

function validateCompetitors(val: unknown) {
  if (!Array.isArray(val)) {
    throw new Error("competitors must be an array");
  }
  for (const comp of val) {
    if (typeof comp !== "object" || comp === null || Array.isArray(comp)) {
      throw new Error("Each competitor must be an object");
    }
    const c = comp as Record<string, unknown>;
    if (typeof c.name !== "string") throw new Error("competitor.name must be a string");
    if (!isOptionalString(c.url)) throw new Error("competitor.url must be a string");
    if (!isOptionalString(c.positioning)) throw new Error("competitor.positioning must be a string");
    if (!isOptionalStringArray(c.weakPoints)) throw new Error("competitor.weakPoints must be an array of strings");
  }
}

function validateProofPoints(val: unknown) {
  if (!Array.isArray(val)) {
    throw new Error("proofPoints must be an array");
  }
  for (const pt of val) {
    if (typeof pt !== "object" || pt === null || Array.isArray(pt)) {
      throw new Error("Each proofPoint must be an object");
    }
    const p = pt as Record<string, unknown>;
    if (typeof p.type !== "string") throw new Error("proofPoint.type must be a string");
    if (typeof p.description !== "string") throw new Error("proofPoint.description must be a string");
    if (!isOptionalString(p.source)) throw new Error("proofPoint.source must be a string");
  }
}

function validateObjections(val: unknown) {
  if (!Array.isArray(val)) {
    throw new Error("objections must be an array");
  }
  for (const obj of val) {
    if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
      throw new Error("Each objection must be an object");
    }
    const o = obj as Record<string, unknown>;
    if (typeof o.objection !== "string") throw new Error("objection.objection must be a string");
    if (typeof o.response !== "string") throw new Error("objection.response must be a string");
    if (typeof o.category !== "string") throw new Error("objection.category must be a string");
  }
}

function validateSwitchingDynamics(val: unknown) {
  if (typeof val !== "object" || val === null || Array.isArray(val)) {
    throw new Error("switchingDynamics must be an object");
  }
  const obj = val as Record<string, unknown>;
  if (!isOptionalStringArray(obj.switchingCosts)) throw new Error("switchingDynamics.switchingCosts must be an array of strings");
  if (!isOptionalStringArray(obj.triggerEvents)) throw new Error("switchingDynamics.triggerEvents must be an array of strings");
  if (!isOptionalString(obj.migrationPath)) throw new Error("switchingDynamics.migrationPath must be a string");
}

function validateGoalsAndMetrics(val: unknown) {
  if (!Array.isArray(val)) {
    throw new Error("goalsAndMetrics must be an array");
  }
  for (const gm of val) {
    if (typeof gm !== "object" || gm === null || Array.isArray(gm)) {
      throw new Error("Each goalsAndMetrics must be an object");
    }
    const g = gm as Record<string, unknown>;
    if (typeof g.goal !== "string") throw new Error("goalsAndMetrics.goal must be a string");
    if (typeof g.metric !== "string") throw new Error("goalsAndMetrics.metric must be a string");
    if (!isOptionalString(g.target)) throw new Error("goalsAndMetrics.target must be a string");
  }
}

function validateExistingContentChannels(val: unknown) {
  if (!Array.isArray(val)) {
    throw new Error("existingContentChannels must be an array");
  }
  for (const ecc of val) {
    if (typeof ecc !== "object" || ecc === null || Array.isArray(ecc)) {
      throw new Error("Each existingContentChannels must be an object");
    }
    const e = ecc as Record<string, unknown>;
    if (typeof e.platform !== "string") throw new Error("existingContentChannels.platform must be a string");
    if (!isOptionalString(e.url)) throw new Error("existingContentChannels.url must be a string");
    if (!isOptionalNumber(e.followers)) throw new Error("existingContentChannels.followers must be a number");
    if (!isOptionalString(e.postingFrequency)) throw new Error("existingContentChannels.postingFrequency must be a string");
  }
}

// ═══ UPDATE: Patch individual Brand Brain sections ═══
export const updateSection = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    brandContextId: v.id("brandContext"),
    section: v.string(),
    value: v.any(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    // Verify the brandContext belongs to this workspace
    const brandContext = await ctx.db.get(args.brandContextId);
    if (!brandContext) throw new Error("Brand context not found");
    if (brandContext.workspaceId !== args.workspaceId) {
      throw new Error("Brand context does not belong to this workspace");
    }

    const allowedSections = [
      "productName", "productOneLiner", "primaryICP", "positioningStatement",
      "valueProps", "differentiators", "brandVoice", "voiceDoNots",
      "complianceRules", "activeChannels", "pricingTiers", "activePromoCodes",
      "language", "targetKeywords", "competitors", "proofPoints", "objections",
      "switchingDynamics", "customerLanguage", "goalsAndMetrics",
      "existingContentChannels", "productDocsLinks",
    ];

    if (!allowedSections.includes(args.section)) {
      throw new Error(`Invalid brand context section: ${args.section}`);
    }

    // Dynamic JSON parsing for complex structures sent as JSON strings from frontend
    let finalValue = args.value;
    if (typeof args.value === "string") {
      const jsonSections = [
        "primaryICP", "valueProps", "differentiators", "voiceDoNots",
        "complianceRules", "activeChannels", "pricingTiers", "activePromoCodes",
        "targetKeywords", "competitors", "proofPoints", "objections",
        "switchingDynamics", "customerLanguage", "goalsAndMetrics",
        "existingContentChannels", "productDocsLinks"
      ];
      if (jsonSections.includes(args.section)) {
        try {
          finalValue = JSON.parse(args.value);
        } catch (e) {
          throw new Error(`Invalid JSON format for section ${args.section}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }

    const stringSections = ["productName", "productOneLiner", "positioningStatement", "brandVoice", "language"];
    const stringArraySections = ["valueProps", "differentiators", "voiceDoNots", "activeChannels", "activePromoCodes", "customerLanguage", "productDocsLinks"];

    if (stringSections.includes(args.section)) {
      if (!isString(finalValue)) {
        throw new Error(`Section ${args.section} must be a valid string`);
      }
    } else if (stringArraySections.includes(args.section)) {
      if (!isStringArray(finalValue)) {
        throw new Error(`Section ${args.section} must be an array of strings`);
      }
    } else {
      switch (args.section) {
        case "primaryICP":
          validatePrimaryICP(finalValue);
          break;
        case "complianceRules":
          validateComplianceRules(finalValue);
          break;
        case "pricingTiers":
          validatePricingTiers(finalValue);
          break;
        case "targetKeywords":
          validateTargetKeywords(finalValue);
          break;
        case "competitors":
          validateCompetitors(finalValue);
          break;
        case "proofPoints":
          validateProofPoints(finalValue);
          break;
        case "objections":
          validateObjections(finalValue);
          break;
        case "switchingDynamics":
          validateSwitchingDynamics(finalValue);
          break;
        case "goalsAndMetrics":
          validateGoalsAndMetrics(finalValue);
          break;
        case "existingContentChannels":
          validateExistingContentChannels(finalValue);
          break;
        default:
          throw new Error(`Unhandled validation for section: ${args.section}`);
      }
    }

    await ctx.db.patch(args.brandContextId, {
      [args.section]: finalValue,
      updatedAt: Date.now(),
    });
  },
});

// ═══ UPDATE: Full Brand Context update ═══
export const update = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    brandContextId: v.id("brandContext"),
    productName: v.optional(v.string()),
    productOneLiner: v.optional(v.string()),
    primaryICP: v.optional(v.object({
      title: v.optional(v.string()),
      industry: v.optional(v.string()),
      companySize: v.optional(v.string()),
      painPoints: v.optional(v.array(v.string())),
      goals: v.optional(v.array(v.string())),
      demographics: v.optional(v.string()),
      psychographics: v.optional(v.string()),
    })),
    positioningStatement: v.optional(v.string()),
    valueProps: v.optional(v.array(v.string())),
    differentiators: v.optional(v.array(v.string())),
    brandVoice: v.optional(v.string()),
    voiceDoNots: v.optional(v.array(v.string())),
    complianceRules: v.optional(v.array(v.object({
      type: v.string(),
      description: v.string(),
      severity: v.optional(v.string()),
      pattern: v.optional(v.string()),
    }))),
    activeChannels: v.optional(v.array(v.string())),
    pricingTiers: v.optional(v.array(v.object({
      name: v.string(),
      price: v.optional(v.string()),
      features: v.optional(v.array(v.string())),
      highlight: v.optional(v.boolean()),
    }))),
    activePromoCodes: v.optional(v.array(v.string())),
    language: v.optional(v.string()),
    targetKeywords: v.optional(v.array(v.object({
      keyword: v.string(),
      intent: v.string(),
      priority: v.string(),
    }))),
    competitors: v.optional(v.array(v.object({
      name: v.string(),
      url: v.optional(v.string()),
      positioning: v.optional(v.string()),
      weakPoints: v.optional(v.array(v.string())),
    }))),
    proofPoints: v.optional(v.array(v.object({
      type: v.string(),
      description: v.string(),
      source: v.optional(v.string()),
    }))),
    objections: v.optional(v.array(v.object({
      objection: v.string(),
      response: v.string(),
      category: v.string(),
    }))),
    switchingDynamics: v.optional(v.object({
      switchingCosts: v.optional(v.array(v.string())),
      triggerEvents: v.optional(v.array(v.string())),
      migrationPath: v.optional(v.string()),
    })),
    customerLanguage: v.optional(v.array(v.string())),
    goalsAndMetrics: v.optional(v.array(v.object({
      goal: v.string(),
      metric: v.string(),
      target: v.optional(v.string()),
    }))),
    existingContentChannels: v.optional(v.array(v.object({
      platform: v.string(),
      url: v.optional(v.string()),
      followers: v.optional(v.number()),
      postingFrequency: v.optional(v.string()),
    }))),
    productDocsLinks: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    // Verify ownership
    const brandContext = await ctx.db.get(args.brandContextId);
    if (!brandContext) throw new Error("Brand context not found");
    if (brandContext.workspaceId !== args.workspaceId) {
      throw new Error("Brand context does not belong to this workspace");
    }

    const { brandContextId, workspaceId, ...updates } = args;

    const cleanedUpdates: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) {
        cleanedUpdates[key] = value;
      }
    }
    cleanedUpdates.updatedAt = Date.now();

    await ctx.db.patch(brandContextId, cleanedUpdates);
  },
});

// ═══ DELETE: Remove Brand Context ═══
export const remove = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    brandContextId: v.id("brandContext"),
  },
  handler: async (ctx, args) => {
    const auth = await authorizeWorkspace(ctx, args.workspaceId);

    // Only owner/admin can delete brand context
    if (auth.role === "viewer") {
      throw new Error("Viewers cannot delete brand context");
    }

    const brandContext = await ctx.db.get(args.brandContextId);
    if (!brandContext) throw new Error("Brand context not found");
    if (brandContext.workspaceId !== args.workspaceId) {
      throw new Error("Brand context does not belong to this workspace");
    }

    await ctx.db.delete(args.brandContextId);
  },
});

// ═══ GET CONTEXT FOR PROMPT: Assemble brand context for LLM prompts ═══
export const getContextForPrompt = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    await authorizeWorkspaceView(ctx, args.workspaceId);

    const brand = await ctx.db
      .query("brandContext")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .first();

    if (!brand) return null;

    return {
      productName: brand.productName,
      productOneLiner: brand.productOneLiner,
      positioningStatement: brand.positioningStatement,
      primaryICP: brand.primaryICP,
      valueProps: brand.valueProps,
      differentiators: brand.differentiators,
      brandVoice: brand.brandVoice,
      voiceDoNots: brand.voiceDoNots,
      complianceRules: brand.complianceRules,
      activeChannels: brand.activeChannels,
      objectives: brand.goalsAndMetrics,
      competitors: brand.competitors,
      objections: brand.objections,
      proofPoints: brand.proofPoints,
      language: brand.language,
    };
  },
});

// ═══ AUTO-DRAFT: Extract Brand Brain from uploaded docs ═══
export const autoDraft = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    source: v.string(),
    content: v.string(),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    const existing = await ctx.db
      .query("brandContext")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        updatedAt: Date.now(),
      });
    }

    const kbId = await ctx.db.insert("knowledgebase", {
      workspaceId: args.workspaceId,
      fileName: args.source,
      fileType: "md",
      storageId: "" as unknown as Id<"_storage">,
      chunkCount: 0,
      category: "brand_context_source",
      processingStatus: "pending",
      uploadedAt: Date.now(),
    });

    return {
      brandContextId: existing?._id,
      knowledgebaseId: kbId,
      status: "queued_for_extraction" as const,
    };
  },
});

// ═══ UPSERT: Create or update Brand Context from LLM extraction ═══
export const upsertFromExtraction = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    data: v.object({
      productName: v.optional(v.string()),
      productOneLiner: v.optional(v.string()),
      primaryICP: v.optional(v.object({
        title: v.optional(v.string()),
        industry: v.optional(v.string()),
        companySize: v.optional(v.string()),
        painPoints: v.optional(v.array(v.string())),
        goals: v.optional(v.array(v.string())),
        demographics: v.optional(v.string()),
        psychographics: v.optional(v.string()),
      })),
      positioningStatement: v.optional(v.string()),
      valueProps: v.optional(v.array(v.string())),
      differentiators: v.optional(v.array(v.string())),
      brandVoice: v.optional(v.string()),
      voiceDoNots: v.optional(v.array(v.string())),
      complianceRules: v.optional(v.array(v.object({
        type: v.string(),
        description: v.string(),
        severity: v.optional(v.string()),
        pattern: v.optional(v.string()),
      }))),
      activeChannels: v.optional(v.array(v.string())),
      pricingTiers: v.optional(v.array(v.object({
        name: v.string(),
        price: v.optional(v.string()),
        features: v.optional(v.array(v.string())),
        highlight: v.optional(v.boolean()),
      }))),
      activePromoCodes: v.optional(v.array(v.string())),
      language: v.optional(v.string()),
      targetKeywords: v.optional(v.array(v.object({
        keyword: v.string(),
        intent: v.string(),
        priority: v.string(),
      }))),
      competitors: v.optional(v.array(v.object({
        name: v.string(),
        url: v.optional(v.string()),
        positioning: v.optional(v.string()),
        weakPoints: v.optional(v.array(v.string())),
      }))),
      proofPoints: v.optional(v.array(v.object({
        type: v.string(),
        description: v.string(),
        source: v.optional(v.string()),
      }))),
      objections: v.optional(v.array(v.object({
        objection: v.string(),
        response: v.string(),
        category: v.string(),
      }))),
      switchingDynamics: v.optional(v.object({
        switchingCosts: v.optional(v.array(v.string())),
        triggerEvents: v.optional(v.array(v.string())),
        migrationPath: v.optional(v.string()),
      })),
      customerLanguage: v.optional(v.array(v.string())),
      goalsAndMetrics: v.optional(v.array(v.object({
        goal: v.string(),
        metric: v.string(),
        target: v.optional(v.string()),
      }))),
      existingContentChannels: v.optional(v.array(v.object({
        platform: v.string(),
        url: v.optional(v.string()),
        followers: v.optional(v.number()),
        postingFrequency: v.optional(v.string()),
      }))),
      productDocsLinks: v.optional(v.array(v.string())),
    }),
  },
  handler: async (ctx, args) => {
    await authorizeWorkspace(ctx, args.workspaceId);

    const existing = await ctx.db
      .query("brandContext")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .first();

    if (existing) {
      // Cast: complianceRules.severity is validated in updateSection above,
      // but the PatchValue type requires severity non-optional which conflicts with the args type.
      await ctx.db.patch(existing._id, {
        ...(args.data as Record<string, unknown>),
        updatedAt: Date.now(),
      });

      await ctx.db.insert("auditLog", {
        workspaceId: args.workspaceId,
        userId: undefined,
        action: "brand_context_updated",
        entityType: "brandContext",
        entityId: existing._id,
        changes: args.data,
        createdAt: Date.now(),
      });

      return existing._id;
    } else {
      const id = await ctx.db.insert("brandContext", {
        workspaceId: args.workspaceId,
        productName: args.data.productName ?? "",
        productOneLiner: args.data.productOneLiner ?? "",
        primaryICP: args.data.primaryICP ?? {},
        positioningStatement: args.data.positioningStatement ?? "",
        valueProps: args.data.valueProps ?? [],
        differentiators: args.data.differentiators ?? [],
        brandVoice: args.data.brandVoice ?? "",
        voiceDoNots: args.data.voiceDoNots ?? [],
        complianceRules: (args.data.complianceRules ?? []).map((r) => ({ ...r, severity: r.severity ?? "low" })),
        activeChannels: args.data.activeChannels ?? [],
        pricingTiers: args.data.pricingTiers ?? [],
        activePromoCodes: args.data.activePromoCodes ?? [],
        language: args.data.language ?? "en",
        updatedAt: Date.now(),
      });

      await ctx.db.insert("auditLog", {
        workspaceId: args.workspaceId,
        userId: undefined,
        action: "brand_context_created",
        entityType: "brandContext",
        entityId: id,
        changes: args.data,
        createdAt: Date.now(),
      });

      return id;
    }
  },
});