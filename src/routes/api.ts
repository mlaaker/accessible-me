// ============================================================
// Accessibility Token — API Routes
// ============================================================
// Public and authenticated endpoints:
//   GET  /api/v1/lookup/:hash    → Public preference lookup
//   GET  /api/v1/preferences     → Get own preferences (auth)
//   PUT  /api/v1/preferences     → Update preferences (auth)
//   GET  /api/v1/profile         → Get own profile (auth)
// ============================================================

import { Hono } from "hono";
import type { Env, UserRow, AccessibilityPreferences } from "../types";
import { requireAuth } from "../middleware/auth";
import { getFromCache, setInCache, invalidateCache } from "../utils/cache";
import { DEFAULT_PREFERENCES } from "../defaults";

// We need separate app types for public vs authenticated routes
const api = new Hono<{
  Bindings: Env;
  Variables: { userId: number; emailHash: string };
}>();

// ----------------------------------------------------------
// GET /api/v1/lookup/:hash
// PUBLIC — no authentication required
// Returns accessibility preferences for a given BLAKE3 hash
// ----------------------------------------------------------
api.get("/lookup/:hash", async (c) => {
  const hash = c.req.param("hash");

  // Validate hash format (should be 64 hex characters)
  if (!hash || !/^[a-f0-9]{64}$/.test(hash)) {
    return c.json(
      { error: "Invalid hash format. Expected 64-character hex string." },
      400
    );
  }

  // Step 1: Check KV cache first (fast path)
  const cached = await getFromCache(hash, c.env.CACHE_KV);
  if (cached) {
    return c.json(
      { hash, preferences: cached, cached: true },
      200,
      {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=300",
      }
    );
  }

  // Step 2: Fall back to D1 database
  const user = await c.env.DB.prepare(
    "SELECT preferences_json FROM users WHERE blake3_hash = ?"
  )
    .bind(hash)
    .first<Pick<UserRow, "preferences_json">>();

  if (!user) {
    return c.json(
      { error: "No preferences found for this hash" },
      404,
      { "Access-Control-Allow-Origin": "*" }
    );
  }

  let preferences: AccessibilityPreferences;
  try {
    preferences = JSON.parse(user.preferences_json);
  } catch {
    preferences = DEFAULT_PREFERENCES;
  }

  // Step 3: Populate cache for next time
  await setInCache(hash, preferences, c.env.CACHE_KV);

  return c.json(
    { hash, preferences, cached: false },
    200,
    {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    }
  );
});

// CORS preflight for the lookup endpoint
api.options("/lookup/:hash", (c) => {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    },
  });
});

// ----------------------------------------------------------
// GET /api/v1/preferences
// AUTHENTICATED — returns the current user's preferences
// ----------------------------------------------------------
api.get("/preferences", requireAuth, async (c) => {
  const userId = c.get("userId");

  const user = await c.env.DB.prepare(
    "SELECT preferences_json FROM users WHERE id = ?"
  )
    .bind(userId)
    .first<Pick<UserRow, "preferences_json">>();

  if (!user) {
    return c.json({ error: "User not found" }, 404);
  }

  let preferences: AccessibilityPreferences;
  try {
    preferences = JSON.parse(user.preferences_json);
  } catch {
    preferences = DEFAULT_PREFERENCES;
  }

  return c.json({ preferences });
});

// ----------------------------------------------------------
// PUT /api/v1/preferences
// AUTHENTICATED — update the current user's preferences
// ----------------------------------------------------------
api.put("/preferences", requireAuth, async (c) => {
  const userId = c.get("userId");
  const emailHash = c.get("emailHash");

  let body: { preferences?: AccessibilityPreferences };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  if (!body.preferences) {
    return c.json({ error: "preferences object is required" }, 400);
  }

  const prefs = body.preferences;

  // Validate the top-level structure has the expected categories
  if (
    !prefs.perceivable ||
    !prefs.operable ||
    !prefs.understandable ||
    !prefs.robust
  ) {
    return c.json(
      {
        error:
          "preferences must include perceivable, operable, understandable, and robust categories",
      },
      400
    );
  }

  // Ensure schema version is set
  prefs.schemaVersion = prefs.schemaVersion || "1.0";

  const prefsJson = JSON.stringify(prefs);
  const now = new Date().toISOString();

  // Update in D1
  await c.env.DB.prepare(
    "UPDATE users SET preferences_json = ?, updated_at = ? WHERE id = ?"
  )
    .bind(prefsJson, now, userId)
    .run();

  // Invalidate KV cache so the public API returns fresh data
  await invalidateCache(emailHash, c.env.CACHE_KV);

  return c.json({ preferences: prefs, updatedAt: now });
});

// ----------------------------------------------------------
// GET /api/v1/profile
// AUTHENTICATED — returns the current user's profile info
// ----------------------------------------------------------
api.get("/profile", requireAuth, async (c) => {
  const userId = c.get("userId");

  const user = await c.env.DB.prepare(
    "SELECT email, blake3_hash, created_at FROM users WHERE id = ?"
  )
    .bind(userId)
    .first<Pick<UserRow, "email" | "blake3_hash" | "created_at">>();

  if (!user) {
    return c.json({ error: "User not found" }, 404);
  }

  return c.json({
    email: user.email,
    blake3Hash: user.blake3_hash,
    createdAt: user.created_at,
  });
});

export default api;
