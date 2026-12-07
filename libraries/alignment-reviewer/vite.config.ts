import babel from "@rolldown/plugin-babel"
import { defineConfig } from "vite-plus"

const reactCompiler = babel({ plugins: [["babel-plugin-react-compiler", {}]] })

export default defineConfig({
  test: {
    include: ["**/*.test.ts"],
    testTimeout: 0,
    hookTimeout: 0,
  },
  pack: [
    {
      entry: { index: "src/index.tsx" },
      platform: "browser",
      dts: true,
      deps: {
        alwaysBundle: [/^@storyteller\/intl\/messages\//],
        dts: { alwaysBundle: [] },
      },
      plugins: [reactCompiler],
    },
    {
      entry: { standalone: "src/standalone.tsx" },
      platform: "browser",
      dts: true,
      clean: false,
      minify: true,
      sourcemap: true,
      define: { "process.env.NODE_ENV": JSON.stringify("production") },
      deps: {
        alwaysBundle: [/.*/],
        onlyBundle: false,
        dts: { alwaysBundle: [] },
      },
      inputOptions: {
        onLog(level, log, handler) {
          if (log.code === "MODULE_LEVEL_DIRECTIVE") return
          handler(level, log)
        },
      },
      plugins: [reactCompiler],
    },
  ],
})
