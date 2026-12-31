import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";

const copies = [
  ["packages/game-core", "node_modules/@bmbdm/game-core"],
  ["packages/maps", "node_modules/@bmbdm/maps"],
  ["packages/net-protocol", "node_modules/@bmbdm/net-protocol"],
];

for (const [source, target] of copies) {
  if (!existsSync(source)) continue;
  rmSync(target, { recursive: true, force: true });
  mkdirSync(dirname(target), { recursive: true });
  cpSync(source, target, {
    recursive: true,
    filter: (path) => !path.includes("node_modules") && !path.includes("coverage"),
  });
}

console.log(`synced ${copies.length} workspace package copies`);
