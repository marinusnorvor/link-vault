import { defineConfig } from "vitest/config"

// Lets tests use the same "@/..." imports as the app (paths from tsconfig.json).
export default defineConfig({
  resolve: { tsconfigPaths: true },
})
