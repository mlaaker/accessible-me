// ============================================================
// Accessibility Token — Auth Middleware
// ============================================================
// Hono middleware that protects routes requiring authentication.
// Extracts the JWT from the session cookie, verifies it, and
// attaches the userId and emailHash to the request context.
// ============================================================

import { createMiddleware } from "hono/factory";
import type { Env } from "../types";
import { extractSessionFromCookie, verifySessionToken } from "../utils/auth";

// Extend Hono's context variables for typed access
type AuthVariables = {
  userId: number;
  emailHash: string;
};

/**
 * Middleware that requires a valid session cookie.
 * If the cookie is missing or invalid, returns 401.
 * If valid, sets `c.get("userId")` and `c.get("emailHash")`.
 */
export const requireAuth = createMiddleware<{
  Bindings: Env;
  Variables: AuthVariables;
}>(async (c, next) => {
  const cookieHeader = c.req.header("cookie");
  const token = extractSessionFromCookie(cookieHeader);

  if (!token) {
    return c.json({ error: "Authentication required" }, 401);
  }

  const claims = await verifySessionToken(token, c.env.JWT_SECRET);
  if (!claims) {
    return c.json({ error: "Invalid or expired session" }, 401);
  }

  c.set("userId", claims.userId);
  c.set("emailHash", claims.emailHash);

  await next();
});
