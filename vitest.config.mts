import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

/**
 * Component tests for the shared client components.
 *
 * Playwright covers the app flows, but a shared table mount with a given selection cannot be reached
 * through any page, so the selection contract is checked here against jsdom. Only `*.test.tsx` runs:
 * the `node:test` files next to the lib helpers keep their own runner.
 */
export default defineConfig({
  // The JSX transform comes from Vitest's own pipeline (oxc); it needs no extra option here.
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.tsx"],
  },
})
