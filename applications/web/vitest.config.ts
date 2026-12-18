import { join } from "node:path"

import { defaultServerConditions } from "vite"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  ssr: {
    resolve: {
      // Resolve @storyteller/epub to src rather than dist
      conditions: ["@storyteller", ...defaultServerConditions],
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    setupFiles: ["src/__tests__/harness/workerDataDir.ts"],
    env: {
      STORYTELLER_DATA_DIR: join(
        import.meta.dirname,
        "src/__fixtures__/__output__",
      ),
      STORYTELLER_TEST_DB: "1",
      STORYTELLER_SECRET_KEY: "test-secret-key",
    },
    testTimeout: 0,
    hookTimeout: 0,
    server: {
      deps: {
        inline: ["next-auth"],
      },
    },
  },
  oxc: {
    jsx: {
      // Disable warnings about using namespaced names with @storyteller/epub's
      // JSX runtime
      throwIfNamespace: false,
    },
  },
})
