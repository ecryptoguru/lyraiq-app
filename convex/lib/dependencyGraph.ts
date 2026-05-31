import { Id } from "../_generated/dataModel";
import { GenericActionCtx } from "convex/server";

export type ArtifactType =
  | "avatar"
  | "offer"
  | "awareness_map"
  | "mechanism"
  | "objection_map"
  | "headline_set"
  | "angle_set"
  | "funnel_path"
  | "creative_concept"
  | "campaign_brief"
  | "contentDraft"
  | "complianceVerdict"
  | "keywordMap"
  | "seoAudit"
  | "imageAsset"
  | "publishedPost"
  | "replyDraft"
  | "qualifiedLead"
  | "emailSequence"
  | "adCampaign"
  | "geoStrategy";

export const SKILL_DEPENDENCIES: Record<string, ArtifactType[]> = {
  contentFactory: ["brandContext" as ArtifactType, "awareness_map"],
  complianceGuard: ["contentDraft"],
  imageStudio: ["brandContext" as ArtifactType],
  distribution: ["contentDraft", "complianceVerdict"],
  paidGrowth: ["avatar", "offer", "awareness_map", "mechanism"],
  strategyBrain: ["brandContext" as ArtifactType],
  seoEngine: ["brandContext" as ArtifactType],
  emailEngine: ["avatar", "offer"],
  salesMachine: ["avatar", "offer"],
  engagementHub: ["brandContext" as ArtifactType],
  croLab: ["brandContext" as ArtifactType, "funnel_path"],
  growthRetention: ["brandContext" as ArtifactType],
  foundationLayer: ["brandContext" as ArtifactType],
};

export const ARTIFACT_PRODUCERS: Record<ArtifactType, string> = {
  avatar: "strategyBrain",
  offer: "strategyBrain",
  awareness_map: "strategyBrain",
  mechanism: "strategyBrain",
  objection_map: "strategyBrain",
  headline_set: "contentFactory",
  angle_set: "contentFactory",
  funnel_path: "paidGrowth",
  creative_concept: "imageStudio",
  campaign_brief: "strategyBrain",
  contentDraft: "contentFactory",
  complianceVerdict: "complianceGuard",
  keywordMap: "seoEngine",
  seoAudit: "seoEngine",
  imageAsset: "imageStudio",
  publishedPost: "distribution",
  replyDraft: "engagementHub",
  qualifiedLead: "salesMachine",
  emailSequence: "emailEngine",
  adCampaign: "paidGrowth",
  geoStrategy: "seoEngine",
};

export async function validateDependencies(
  ctx: GenericActionCtx<Record<string, unknown>>,
  workspaceId: Id<"workspaces">,
  podName: string,
): Promise<{ valid: boolean; missing: ArtifactType[] }> {
  const required = SKILL_DEPENDENCIES[podName] ?? [];
  const artifacts = await ctx.runQuery(
    (await import("../_generated/api")).internal.campaignArtifacts.listActive,
    { workspaceId },
  );
  const available = new Set(artifacts.map((a: { artifactType: string }) => a.artifactType));
  available.add("brandContext");
  const missing = required.filter((r) => !available.has(r));
  return { valid: missing.length === 0, missing };
}

export function getProducerForArtifact(artifactType: ArtifactType): string | undefined {
  return ARTIFACT_PRODUCERS[artifactType];
}

export function getDependencyChain(podName: string): string[][] {
  const required = SKILL_DEPENDENCIES[podName] ?? [];
  const chains: string[][] = [];

  for (const artifactType of required) {
    if (artifactType === "brandContext") continue;
    const producer = ARTIFACT_PRODUCERS[artifactType];
    if (producer) {
      const producerDeps = SKILL_DEPENDENCIES[producer] ?? [];
      const producerRequiredArtifacts = producerDeps.filter(
        (d) => d !== "brandContext" && ARTIFACT_PRODUCERS[d] !== undefined,
      );
      if (producerRequiredArtifacts.length > 0) {
        chains.push([
          ...producerRequiredArtifacts.map((a) => ARTIFACT_PRODUCERS[a]!),
          producer,
        ]);
      } else {
        chains.push([producer]);
      }
    }
  }

  return chains;
}