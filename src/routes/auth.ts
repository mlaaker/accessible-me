// ============================================================
// Accessibility Token — Authentication Routes
// ============================================================
// Handles the magic link auth flow:
//   1. POST /api/v1/auth/magic-link  → request a magic link
//   2. GET  /api/v1/auth/verify      → verify token, start session
//   3. POST /api/v1/auth/logout      → end session
// ============================================================

import { Hono } from "hono";
import type { Env, UserRow, MagicLinkRow } from "../types";
import { hashEmail, isValidEmail } from "../utils/hash";
import {
  createSessionToken,
  buildSessionCookie,
  buildLogoutCookie,
} from "../utils/auth";
import { DEFAULT_PREFERENCES } from "../defaults";

const auth = new Hono<{ Bindings: Env }>();

// ----------------------------------------------------------
// POST /api/v1/auth/magic-link
// Body: { "email": "user@example.com" }
// ----------------------------------------------------------
auth.post("/magic-link", async (c) => {
  let body: { email?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const email = body.email?.trim().toLowerCase();
  if (!email || !isValidEmail(email)) {
    return c.json({ error: "A valid email address is required" }, 400);
  }

  // Generate a cryptographically random token
  const tokenBytes = new Uint8Array(32);
  crypto.getRandomValues(tokenBytes);
  const token = Array.from(tokenBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // Expires in 15 minutes
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  // Ensure user exists (create if new)
  const blake3Hash = hashEmail(email);
  const existingUser = await c.env.DB.prepare(
    "SELECT id FROM users WHERE email = ?"
  )
    .bind(email)
    .first<UserRow>();

  if (!existingUser) {
    await c.env.DB.prepare(
      "INSERT INTO users (email, blake3_hash, preferences_json) VALUES (?, ?, ?)"
    )
      .bind(email, blake3Hash, JSON.stringify(DEFAULT_PREFERENCES))
      .run();
  }

  // Store the magic link token
  await c.env.DB.prepare(
    "INSERT INTO magic_links (email, token, expires_at) VALUES (?, ?, ?)"
  )
    .bind(email, token, expiresAt)
    .run();

  // Build the verification URL
  const verifyUrl = `${c.env.MAGIC_LINK_BASE_URL}/api/v1/auth/verify?token=${token}`;

  // Try to send email via Resend if API key is configured
  if (c.env.RESEND_API_KEY) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${c.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Accessibility Token <noreply@a11ytoken.com>",
          to: [email],
          subject: "Your Accessibility Token sign-in link",
          html: `
            <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
              <h1 style="color: #1a1a2e; font-size: 24px;">Accessibility Token</h1>
              <p>Click the button below to sign in to your accessibility preferences dashboard:</p>
              <a href="${verifyUrl}"
                 style="display: inline-block; background: #6366f1; color: white;
                        padding: 12px 24px; border-radius: 8px; text-decoration: none;
                        font-weight: 600; margin: 16px 0;">
                Sign In
              </a>
              <p style="color: #666; font-size: 14px;">
                This link expires in 15 minutes. If you didn't request this, you can safely ignore this email.
              </p>
            </div>
          `,
        }),
      });
    } catch (err) {
      console.error("Failed to send email via Resend:", err);
    }
  }

  // Always return success (don't reveal if email exists)
  // In development mode (no Resend key), include the link for testing
  const response: Record<string, unknown> = {
    success: true,
    message: "If that email is registered, a sign-in link has been sent.",
  };

  // DEV MODE: Include the magic link directly for testing
  if (!c.env.RESEND_API_KEY) {
    response.dev_verify_url = verifyUrl;
    response.dev_note =
      "No RESEND_API_KEY configured — showing link directly for development.";
  }

  return c.json(response);
});

// ----------------------------------------------------------
// GET /api/v1/auth/verify?token=...
// Verifies the magic link and creates a session
// ----------------------------------------------------------
auth.get("/verify", async (c) => {
  const token = c.req.query("token");
  if (!token) {
    return c.json({ error: "Token is required" }, 400);
  }

  // Look up the token
  const magicLink = await c.env.DB.prepare(
    "SELECT * FROM magic_links WHERE token = ? AND used = 0"
  )
    .bind(token)
    .first<MagicLinkRow>();

  if (!magicLink) {
    // Redirect to login with error
    return c.redirect("/login.html?error=invalid_token");
  }

  // Check expiration
  if (new Date(magicLink.expires_at) < new Date()) {
    return c.redirect("/login.html?error=expired_token");
  }

  // Mark token as used
  await c.env.DB.prepare("UPDATE magic_links SET used = 1 WHERE id = ?")
    .bind(magicLink.id)
    .run();

  // Get the user
  const user = await c.env.DB.prepare(
    "SELECT * FROM users WHERE email = ?"
  )
    .bind(magicLink.email)
    .first<UserRow>();

  if (!user) {
    return c.redirect("/login.html?error=user_not_found");
  }

  // Create a session JWT
  const sessionToken = await createSessionToken(
    user.id,
    user.blake3_hash,
    c.env.JWT_SECRET
  );

  // Set the session cookie and redirect to dashboard
  return new Response(null, {
    status: 302,
    headers: {
      Location: "/dashboard.html",
      "Set-Cookie": buildSessionCookie(sessionToken),
    },
  });
});

// ----------------------------------------------------------
// POST /api/v1/auth/logout
// Clears the session cookie
// ----------------------------------------------------------
auth.post("/logout", async (c) => {
  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": buildLogoutCookie(),
    },
  });
});

export default auth;
