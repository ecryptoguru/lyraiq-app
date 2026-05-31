/**
 * ═══ CLIENT-SIDE CHUNKING UTILITY ═══
 *
 * Splits text into overlapping chunks for knowledgebase ingestion.
 * Uses rough token estimation (4 chars ≈ 1 token) for chunk sizing.
 */

const CHARS_PER_TOKEN = 4;

/**
 * Estimate token count for a string (rough approximation).
 * 4 characters ≈ 1 token for English text.
 */
export function countTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN);
}

/**
 * Split text into overlapping chunks.
 * Each chunk targets `maxTokens` tokens with `overlap` tokens of overlap.
 * Splits on paragraph boundaries when possible, falls back to sentences,
 * then to character offsets.
 */
export function chunkText(
  text: string,
  maxTokens: number = 500,
  overlap: number = 100,
): string[] {
  if (!text || text.trim().length === 0) return [];

  const maxChars = maxTokens * CHARS_PER_TOKEN;
  const overlapChars = overlap * CHARS_PER_TOKEN;

  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0);

  if (paragraphs.length === 0) return [text.trim()].filter(Boolean);

  const chunks: string[] = [];
  let currentChunk = "";

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();

    // If adding this paragraph would exceed the limit, flush current chunk
    if (currentChunk.length > 0 && currentChunk.length + trimmed.length + 2 > maxChars) {
      chunks.push(currentChunk.trim());
      // Keep overlap from end of previous chunk
      const overlapText = currentChunk.slice(-overlapChars);
      currentChunk = overlapText + "\n\n" + trimmed;
    } else {
      currentChunk = currentChunk.length > 0
        ? currentChunk + "\n\n" + trimmed
        : trimmed;
    }

    // If a single paragraph exceeds maxChars, split it by sentences
    if (currentChunk.length > maxChars * 1.5) {
      const sentences = currentChunk.split(/(?<=[.!?])\s+/);
      let subChunk = "";
      for (const sentence of sentences) {
        if (subChunk.length > 0 && subChunk.length + sentence.length > maxChars) {
          chunks.push(subChunk.trim());
          const overlapText = subChunk.slice(-overlapChars);
          subChunk = overlapText + " " + sentence;
        } else {
          subChunk = subChunk.length > 0 ? subChunk + " " + sentence : sentence;
        }
      }
      if (subChunk.trim().length > 0) {
        currentChunk = subChunk;
      }
    }
  }

  if (currentChunk.trim().length > 0) {
    chunks.push(currentChunk.trim());
  }

  return chunks.filter((c) => c.length > 0);
}

/**
 * Read file content client-side. Supports .txt and .md files.
 * Returns the text content of the file.
 */
export async function readFileContent(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read file as text"));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("File read error"));
    reader.readAsText(file);
  });
}

/** Supported file types for knowledgebase upload */
const SUPPORTED_EXTENSIONS = ["txt", "md", "pdf"];

/**
 * Check if a file type is supported for knowledgebase upload.
 */
export function isSupportedFileType(file: File): boolean {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return SUPPORTED_EXTENSIONS.includes(extension);
}

/** Get file extension from a File object */
export function getFileExtension(file: File): string {
  return file.name.split(".").pop()?.toLowerCase() ?? "";
}

/** Category definitions for the knowledgebase */
export const KNOWLEDGEBASE_CATEGORIES = [
  { value: "brand_guidelines", label: "Brand Guidelines" },
  { value: "market_research", label: "Market Research" },
  { value: "competitor_analysis", label: "Competitor Analysis" },
  { value: "product_docs", label: "Product Docs" },
  { value: "scripts_and_templates", label: "Scripts & Templates" },
  { value: "other", label: "Other" },
] as const;

export type KnowledgebaseCategory = (typeof KNOWLEDGEBASE_CATEGORIES)[number]["value"];