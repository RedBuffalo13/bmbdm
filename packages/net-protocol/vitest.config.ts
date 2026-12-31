import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@bmbdm/game-core": fileURLToPath(new URL("../game-core/src/index.ts", import.meta.url)),
    },
  },
});
