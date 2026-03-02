// ============================================================
// Accessibility Token — Main Application Entry Point
// ============================================================
// A Gravatar-like service for universal accessibility
// preferences, powered by BLAKE3 hashing and hosted on
// Cloudflare Workers.
//
// Architecture:
//   Hono (routing) → D1 (database) → KV (cache)
//   Static HTML/CSS/JS served from /public
// ============================================================

import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env } from "./types";
import authRoutes from "./routes/auth";
import apiRoutes from "./routes/api";

const app = new Hono<{ Bindings: Env }>();

// ----------------------------------------------------------
// Global CORS for the public lookup API
// ----------------------------------------------------------
app.use(
  "/api/v1/lookup/*",
  cors({
    origin: "*",
    allowMethods: ["GET", "OPTIONS"],
    allowHeaders: ["Content-Type"],
    maxAge: 86400,
  })
);

// ----------------------------------------------------------
// Mount route modules
// ----------------------------------------------------------
app.route("/api/v1/auth", authRoutes);
app.route("/api/v1", apiRoutes);

// ----------------------------------------------------------
// Health check endpoint
// ----------------------------------------------------------
app.get("/api/health", (c) => {
  return c.json({
    status: "ok",
    service: "accessibility-token",
    version: "1.0.0",
  });
});

// ----------------------------------------------------------
// Static assets are served automatically by Cloudflare's
// asset binding (configured in wrangler.jsonc).
// This catch-all handles SPA-style routing for the frontend.
// ----------------------------------------------------------

export default app;
