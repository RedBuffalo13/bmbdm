import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@bmbdm/game-core": fileURLToPath(new URL("../../packages/game-core/src/index.ts", import.meta.url)),
      "@bmbdm/maps": fileURLToPath(new URL("../../packages/maps/src/index.ts", import.meta.url)),
      "@bmbdm/net-protocol": fileURLToPath(new URL("../../packages/net-protocol/src/index.ts", import.meta.url)),
    },
  },
});
