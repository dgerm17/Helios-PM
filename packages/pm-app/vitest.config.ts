import { defineConfig } from "vitest/config";

// Pure-logic unit tests for the Vault↔PM helpers. Node environment — these
// helpers have no React/Supabase/DOM dependencies (only erased type imports).
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
