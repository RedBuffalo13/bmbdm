import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { inspectAssetDirectory } from "./asset-report.js";

const root = resolve(process.argv[2] ?? "assets/generated");
if (!existsSync(root)) {
  console.error(`asset directory does not exist: ${root}`);
  process.exit(2);
}

const report = inspectAssetDirectory(root);
console.log(JSON.stringify(report, null, 2));
if (report.unsupportedFiles.length > 0) process.exit(6);
