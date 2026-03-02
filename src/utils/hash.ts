// ============================================================
// Accessibility Token — BLAKE3 Hashing Utility
// ============================================================
// Hashes email addresses using BLAKE3 to create a privacy-safe
// lookup key. Similar to how Gravatar uses MD5/SHA256, but with
// the modern, faster BLAKE3 algorithm.
//
// Uses @noble/hashes — a pure JavaScript implementation that
// works reliably in Cloudflare Workers (no WASM needed).
// ============================================================

import { blake3 } from "@noble/hashes/blake3.js";
import { bytesToHex } from "@noble/hashes/utils.js";

/**
 * Hash an email address with BLAKE3 and return the hex string.
 *
 * Steps:
 * 1. Trim whitespace
 * 2. Convert to lowercase (email addresses are case-insensitive)
 * 3. Hash with BLAKE3
 * 4. Return as lowercase hex string
 *
 * @param email - The raw email address to hash
 * @returns 64-character lowercase hex string (256-bit BLAKE3 hash)
 */
export function hashEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const hashBytes = blake3(new TextEncoder().encode(normalized));
  return bytesToHex(hashBytes);
}

/**
 * Validate that a string looks like a valid email address.
 * This is a basic check — not a full RFC 5322 validator.
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}
