import { timingSafeEqual } from "node:crypto"

/**
 * Extracts a Bearer token from an HTTP Authorization header.
 * Returns null if the header is missing, malformed, or empty.
 */
export function extractBearerToken(authHeader: string | null | undefined): string | null {
  if (!authHeader) return null
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim())
  if (!match) return null
  const token = match[1].trim()
  return token.length > 0 ? token : null
}

/**
 * Constant-time UTF-8 secret comparison to prevent timing side-channels.
 */
export function verifySecret(provided: string | null | undefined, expected: string | null | undefined): boolean {
  if (!provided || !expected) return false
  const a = Buffer.from(provided, "utf8")
  const b = Buffer.from(expected, "utf8")
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export type EtlAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string }

/**
 * Validates an incoming admin ETL request against ETL_SECRET without leaking
 * environment variable names or values.
 */
export function authorizeEtlRequest(
  authHeader: string | null | undefined,
  expectedSecret: string | undefined
): EtlAuthResult {
  if (!expectedSecret || expectedSecret.trim().length === 0) {
    return { ok: false, status: 503, error: "ETL service is not configured" }
  }
  const token = extractBearerToken(authHeader)
  if (!verifySecret(token, expectedSecret)) {
    return { ok: false, status: 401, error: "unauthorized" }
  }
  return { ok: true }
}
