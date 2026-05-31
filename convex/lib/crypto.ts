/**
 * ═══ TOKEN ENCRYPTION (Convex Server-Side) ═══
 *
 * Uses Web Crypto API (AES-GCM) to encrypt sensitive OAuth tokens
 * before storing them in the database. The encryption key is sourced
 * from the TOKEN_ENCRYPTION_KEY environment variable.
 *
 * Migration-safe: if decryption fails, returns the original value
 * (plaintext from before encryption was enabled) and logs a warning.
 */

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder();

function getEncryptionKey(): string {
  const key = process.env.TOKEN_ENCRYPTION_KEY;
  if (!key) {
    throw new Error("TOKEN_ENCRYPTION_KEY environment variable is required");
  }
  return key;
}

async function deriveKey(secret: string): Promise<CryptoKey> {
  const keyData = ENCODER.encode(secret);
  const hash = await crypto.subtle.digest("SHA-256", keyData);
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}

function arrayToBase64(bytes: Uint8Array): string {
  const bin = Array.from(bytes, (b) => String.fromCharCode(b));
  return btoa(bin.join(""));
}

function base64ToArray(base64: string): Uint8Array {
  const bin = atob(base64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/**
 * Encrypt a plaintext string using AES-GCM.
 * Returns a base64-encoded string containing IV + ciphertext + auth tag.
 */
export async function encrypt(plaintext: string): Promise<string> {
  const key = await deriveKey(getEncryptionKey());
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    ENCODER.encode(plaintext)
  );
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encrypted), iv.length);
  return arrayToBase64(combined);
}

/**
 * Decrypt a ciphertext produced by `encrypt`.
 * If decryption fails (e.g. plaintext from before encryption),
 * returns the original value and logs a warning.
 */
export async function decrypt(ciphertext: string): Promise<string> {
  if (!ciphertext || ciphertext.length < 20) {
    // Too short to be valid encrypted data; likely empty or legacy plain
    return ciphertext;
  }

  try {
    const key = await deriveKey(getEncryptionKey());
    const combined = base64ToArray(ciphertext);
    const iv = combined.slice(0, 12);
    const encrypted = combined.slice(12);
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      encrypted
    );
    return DECODER.decode(decrypted);
  } catch {
    // Decryption failed — treat as plaintext (backward compatibility)
    console.warn("[crypto] Decryption failed; returning plaintext. Re-authenticate to re-encrypt.");
    return ciphertext;
  }
}
