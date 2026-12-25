import test from "node:test"
import assert from "node:assert/strict"
import {
  extractBearerToken,
  verifySecret,
  authorizeEtlRequest,
} from "../lib/security/etl-auth.ts"

test("extractBearerToken parses valid Bearer headers and rejects malformed ones", () => {
  assert.equal(extractBearerToken("Bearer my-secret-token"), "my-secret-token")
  assert.equal(extractBearerToken("bearer   padded-token  "), "padded-token")
  assert.equal(extractBearerToken("Basic abc123"), null)
  assert.equal(extractBearerToken("Bearer   "), null)
  assert.equal(extractBearerToken(""), null)
  assert.equal(extractBearerToken(null), null)
})

test("verifySecret compares UTF-8 strings in constant time and handles length mismatches", () => {
  assert.equal(verifySecret("s3cr3t-value", "s3cr3t-value"), true)
  assert.equal(verifySecret("s3cr3t-value", "s3cr3t-valuE"), false)
  assert.equal(verifySecret("short", "much-longer-secret"), false)
  assert.equal(verifySecret("סיסמה", "סיסמה"), true)
  assert.equal(verifySecret("", "non-empty"), false)
  assert.equal(verifySecret(null, "non-empty"), false)
})

test("authorizeEtlRequest returns 503 without leaking env var names when ETL_SECRET is unset", () => {
  const res = authorizeEtlRequest("Bearer anything", undefined)
  assert.equal(res.ok, false)
  assert.equal(res.status, 503)
  assert.ok(!res.error.includes("ETL_SECRET"), "Error response must not leak env variable names")
})

test("authorizeEtlRequest returns 401 for missing/wrong tokens and ok:true for matching token", () => {
  const missing = authorizeEtlRequest(null, "top-secret-42")
  assert.deepEqual(missing, { ok: false, status: 401, error: "unauthorized" })

  const wrong = authorizeEtlRequest("Bearer wrong-secret", "top-secret-42")
  assert.deepEqual(wrong, { ok: false, status: 401, error: "unauthorized" })

  const valid = authorizeEtlRequest("Bearer top-secret-42", "top-secret-42")
  assert.deepEqual(valid, { ok: true })
})
