import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: process.env.SUPABASE_LOCAL_URL ? ["tests/integration/**/*.test.js"] : ["tests/unit/**/*.test.js"],
    coverage: { include: ["src/utils/**"], reporter: ["text", "html"], reportOnFailure: true },
  },
});
