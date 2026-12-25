import { defineConfig } from "eslint/config"
import next from "eslint-config-next"

export default defineConfig([
  {
    ignores: [".next/**", "node_modules/**", "out/**"],
  },
  ...next,
  {
    rules: {
      "react-hooks/static-components": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
])
