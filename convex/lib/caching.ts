// LLM prompt caching layer
// Layer 1: Static prefix (~1200-1500 tokens) — CACHED by Azure OpenAI
// Layer 2: Semi-static (~300-600 tokens) — session cached
// Layer 3: Dynamic (~100-300 tokens) — NEVER cached

export interface CacheLayer {
  staticPrefix: string;   // System instructions + Brand Brain + Tool defs
  semiStatic: string;     // Procedural memory + Campaign artifacts
  dynamic: string;        // Current task + platform + angle
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export interface CacheStats {
  layer1Tokens: number;
  layer2Tokens: number;
  layer3Tokens: number;
  totalTokens: number;
  estimatedSavingsPercent: number;
}

export function calculateCacheStats(layer: CacheLayer): CacheStats {
  const layer1 = estimateTokens(layer.staticPrefix);
  const layer2 = estimateTokens(layer.semiStatic);
  const layer3 = estimateTokens(layer.dynamic);
  const total = layer1 + layer2 + layer3;

  // Azure Prompt Caching gives ~50% discount on cached tokens
  // Layer 1 is always cached, Layer 2 is session-cached
  const savingsFromCaching = (layer1 * 0.5) + (layer2 * 0.25);

  return {
    layer1Tokens: layer1,
    layer2Tokens: layer2,
    layer3Tokens: layer3,
    totalTokens: total,
    estimatedSavingsPercent: total > 0 ? Math.round((savingsFromCaching / total) * 100) : 0,
  };
}