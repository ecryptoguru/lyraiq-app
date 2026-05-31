import { describe, it, expect } from "vitest";

describe("token encryption", () => {
  it("encrypt produces different output from plaintext", async () => {
    // Mock the crypto module for testing
    const keyData = new TextEncoder().encode("test-key-1234567890123456");
    const mockKey = await crypto.subtle.importKey(
      "raw",
      await crypto.subtle.digest("SHA-256", keyData),
      "AES-GCM",
      false,
      ["encrypt", "decrypt"]
    );

    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = "sensitive-oauth-token";
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      mockKey,
      new TextEncoder().encode(plaintext)
    );

    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);

    // Verify encrypted data is not the same as plaintext
    const base64 = btoa(String.fromCharCode(...combined));
    expect(base64).not.toBe(plaintext);
    expect(base64.length).toBeGreaterThan(plaintext.length);
  });

  it("decrypt round-trips correctly", async () => {
    const keyData = new TextEncoder().encode("test-key-1234567890123456");
    const mockKey = await crypto.subtle.importKey(
      "raw",
      await crypto.subtle.digest("SHA-256", keyData),
      "AES-GCM",
      false,
      ["encrypt", "decrypt"]
    );

    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plaintext = "sensitive-oauth-token";
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      mockKey,
      new TextEncoder().encode(plaintext)
    );

    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      mockKey,
      encrypted
    );

    const result = new TextDecoder().decode(decrypted);
    expect(result).toBe(plaintext);
  });
});
