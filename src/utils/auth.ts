// ============================================================
// Accessibility Token — JWT Session Management
// ============================================================
// Handles creating and verifying JWT session tokens, plus
// cookie helpers for setting/clearing the session cookie.
// ============================================================

import { SignJWT, jwtVerify } from "jose";
import type { SessionClaims } from "../types";

const SESSION_COOKIE_NAME = "ame_session";
const SESSION_DURATION = "2h"; // Sessions last 2 hours

/**
 * Create a signed JWT session token.
 *
 * @param userId - The user's database ID
 * @param emailHash - The user's BLAKE3 email hash
 * @param secret - The JWT signing secret
 * @returns Signed JWT string
 */
export async function createSessionToken(
  userId: number,
  emailHash: string,
  secret: string
): Promise<string> {
  const secretKey = new TextEncoder().encode(secret);

  return new SignJWT({ userId, emailHash })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(SESSION_DURATION)
    .setIssuer("accessible-me")
    .sign(secretKey);
}

/**
 * Verify a JWT session token and extract claims.
 *
 * @param token - The JWT string to verify
 * @param secret - The JWT signing secret
 * @returns Session claims if valid, null if invalid/expired
 */
export async function verifySessionToken(
  token: string,
  secret: string
): Promise<SessionClaims | null> {
  try {
    const secretKey = new TextEncoder().encode(secret);
    const { payload } = await jwtVerify(token, secretKey, {
      issuer: "accessible-me",
    });

    if (
      typeof payload.userId === "number" &&
      typeof payload.emailHash === "string"
    ) {
      return {
        userId: payload.userId,
        emailHash: payload.emailHash,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Extract the session token from a Cookie header string.
 */
export function extractSessionFromCookie(
  cookieHeader: string | undefined
): string | null {
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(";").map((c) => c.trim());
  for (const cookie of cookies) {
    const [name, ...valueParts] = cookie.split("=");
    if (name === SESSION_COOKIE_NAME) {
      return valueParts.join("="); // rejoin in case value contains '='
    }
  }
  return null;
}

/**
 * Build a Set-Cookie header value for setting the session.
 */
export function buildSessionCookie(token: string): string {
  return [
    `${SESSION_COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    "Max-Age=7200", // 2 hours in seconds
  ].join("; ");
}

/**
 * Build a Set-Cookie header value for clearing the session.
 */
export function buildLogoutCookie(): string {
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "Secure",
    "SameSite=Lax",
    "Max-Age=0",
  ].join("; ");
}
