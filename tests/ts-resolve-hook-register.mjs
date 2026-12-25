// Registers the test-only ESM resolver hook (see ts-resolve-hook.mjs).
// Used via `node --import ./tests/ts-resolve-hook-register.mjs`, which is the
// supported replacement for the deprecated `--loader` flag.
import { register } from "node:module"
import { pathToFileURL } from "node:url"

register("./ts-resolve-hook.mjs", pathToFileURL(import.meta.filename))
