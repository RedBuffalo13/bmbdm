import { readdirSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const SUPPORTED_EXTENSIONS = new Set([".glb", ".gltf", ".bin", ".png", ".jpg", ".jpeg", ".webp", ".ktx2"]);

export interface AssetReport {
  root: string;
  fileCount: number;
  totalBytes: number;
  unsupportedFiles: string[];
}

export function inspectAssetDirectory(root: string): AssetReport {
  const unsupportedFiles: string[] = [];
  let fileCount = 0;
  let totalBytes = 0;

  function visit(directory: string): void {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(path);
        continue;
      }
      if (!entry.isFile()) continue;
      fileCount += 1;
      totalBytes += statSync(path).size;
      const extension = extname(entry.name).toLowerCase();
      if (!SUPPORTED_EXTENSIONS.has(extension) && entry.name !== "README.md") {
        unsupportedFiles.push(relative(root, path));
      }
    }
  }

  visit(root);
  return { root, fileCount, totalBytes, unsupportedFiles };
}
