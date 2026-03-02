// ============================================================
// Accessibility Token — KV Cache Helpers
// ============================================================
// Manages the Cloudflare KV cache layer that sits in front of
// the D1 database. Public API lookups check KV first for fast
// responses, then fall back to D1 on cache miss.
// ============================================================

import type { AccessibilityPreferences } from "../types";

const CACHE_TTL_SECONDS = 3600; // 1 hour

/**
 * Try to get accessibility preferences from KV cache.
 *
 * @param hash - BLAKE3 hash of the user's email
 * @param kv - Cloudflare KV namespace binding
 * @returns Parsed preferences if cached, null on cache miss
 */
export async function getFromCache(
  hash: string,
  kv: KVNamespace
): Promise<AccessibilityPreferences | null> {
  const cached = await kv.get(hash, "text");
  if (!cached) return null;

  try {
    return JSON.parse(cached) as AccessibilityPreferences;
  } catch {
    // Corrupted cache entry — delete it
    await kv.delete(hash);
    return null;
  }
}

/**
 * Store accessibility preferences in KV cache.
 *
 * @param hash - BLAKE3 hash of the user's email
 * @param preferences - The preferences object to cache
 * @param kv - Cloudflare KV namespace binding
 */
export async function setInCache(
  hash: string,
  preferences: AccessibilityPreferences,
  kv: KVNamespace
): Promise<void> {
  await kv.put(hash, JSON.stringify(preferences), {
    expirationTtl: CACHE_TTL_SECONDS,
  });
}

/**
 * Invalidate (delete) a cached entry. Called when a user
 * updates their preferences so stale data isn't served.
 *
 * @param hash - BLAKE3 hash of the user's email
 * @param kv - Cloudflare KV namespace binding
 */
export async function invalidateCache(
  hash: string,
  kv: KVNamespace
): Promise<void> {
  await kv.delete(hash);
}
