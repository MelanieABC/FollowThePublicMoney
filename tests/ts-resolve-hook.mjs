// Test-only ESM resolver hook.
//
// The app uses tsconfig `moduleResolution: "bundler"`, so internal imports are
// written without a file extension (`./docs-data`). Next/webpack resolves those,
// but plain `node --experimental-strip-types` does not, and the old
// `--experimental-specifier-resolution=node` flag was removed in Node 22.
// Without this hook the test files cannot import anything from lib/.
//
// Resolution order mirrors the bundler: exact -> .ts -> .tsx -> /index.ts.
// Also maps the `@/` path alias to the repo root, matching tsconfig `paths`.

import { existsSync } from "node:fs"
import { fileURLToPath, pathToFileURL } from "node:url"
import { dirname, resolve as resolvePath } from "node:path"

const REPO_ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), "..")
const CANDIDATE_SUFFIXES = [".ts", ".tsx", "/index.ts", "/index.tsx", ".js", ".mjs"]

function firstExisting(basePath) {
  if (existsSync(basePath) && !basePath.endsWith("/")) {
    return basePath
  }
  for (const suffix of CANDIDATE_SUFFIXES) {
    const candidate = `${basePath}${suffix}`
    if (existsSync(candidate)) return candidate
  }
  return null
}

export async function resolve(specifier, context, nextResolve) {
  // `@/foo` path alias -> <repo root>/foo
  if (specifier.startsWith("@/")) {
    const resolved = firstExisting(resolvePath(REPO_ROOT, specifier.slice(2)))
    if (resolved) return { url: pathToFileURL(resolved).href, shortCircuit: true }
  }

  // Extensionless relative imports
  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    const parentPath = context.parentURL ? fileURLToPath(context.parentURL) : REPO_ROOT
    const resolved = firstExisting(resolvePath(dirname(parentPath), specifier))
    if (resolved) return { url: pathToFileURL(resolved).href, shortCircuit: true }
  }

  return nextResolve(specifier, context)
}
