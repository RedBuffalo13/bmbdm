import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  publicDir: fileURLToPath(new URL("../../assets/generated/runtime", import.meta.url)),
  server: {
    watch: {
      ignored: ["**/assets/generated/runtime/**"],
    },
  },
  resolve: {
    alias: {
      "@bmbdm/game-core": fileURLToPath(
        new URL("../../packages/game-core/src/index.ts", import.meta.url),
      ),
      "@bmbdm/maps": fileURLToPath(new URL("../../packages/maps/src/index.ts", import.meta.url)),
      "@bmbdm/net-protocol": fileURLToPath(
        new URL("../../packages/net-protocol/src/index.ts", import.meta.url),
      ),
    },
  },
});
