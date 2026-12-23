import { defaultServerConditions } from "vite"
import { defineConfig } from "vitest/config"

export default defineConfig({
  ssr: {
    resolve: {
      conditions: ["@storyteller", ...defaultServerConditions],
    },
  },
  test: {
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    testTimeout: 0,
    hookTimeout: 0,
    fileParallelism: false,
  },
  oxc: {
    jsx: {
      throwIfNamespace: false,
    },
  },
})
