import { azure } from "@ai-sdk/azure";
import { openai } from "@ai-sdk/openai";

export const MODEL_CONFIG = {
  strategic: { model: azure("gpt-5.4"), maxTokens: 1500, temperature: 0.7 },
  quality: { model: azure("gpt-5.4-mini"), maxTokens: 500, temperature: 0.8 },
  classification: { model: azure("gpt-5.4-nano"), maxTokens: 200, temperature: 0.0 },
  image: { model: azure("gpt-image-2"), temperature: 0.5 },
  embedding: { model: azure("text-embedding-3-small"), temperature: 0.0 },
} as const;

export type ModelTier = keyof typeof MODEL_CONFIG;

// Fallback provider configuration for circuit-breaker behavior
export const FALLBACK_MODELS: Record<ModelTier, { provider: () => unknown; modelId: string }> = {
  strategic: { provider: () => openai("gpt-4o"), modelId: "gpt-4o" },
  quality: { provider: () => openai("gpt-4o-mini"), modelId: "gpt-4o-mini" },
  classification: { provider: () => openai("gpt-4o-mini"), modelId: "gpt-4o-mini" },
  image: { provider: () => openai("dall-e-3"), modelId: "dall-e-3" },
  embedding: { provider: () => openai("text-embedding-3-small"), modelId: "text-embedding-3-small" },
};

export function getModelString(tier: ModelTier): string {
  // The azure() wrapper returns a model provider object; we can't easily stringify it.
  // Use known model IDs for cost estimation.
  const knownIds: Record<ModelTier, string> = {
    strategic: "gpt-5.4",
    quality: "gpt-5.4-mini",
    classification: "gpt-5.4-nano",
    image: "gpt-image-2",
    embedding: "text-embedding-3-small",
  };
  return knownIds[tier];
}