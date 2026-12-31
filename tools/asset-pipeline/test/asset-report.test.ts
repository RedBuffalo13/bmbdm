import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { inspectAssetDirectory } from "../src/index.js";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("inspectAssetDirectory", () => {
  it("counts supported runtime assets and reports unsupported files", () => {
    const root = mkdtempSync(join(tmpdir(), "bmbdm-assets-"));
    roots.push(root);
    writeFileSync(join(root, "wall.glb"), "glb");
    writeFileSync(join(root, "notes.txt"), "not a runtime asset");

    const report = inspectAssetDirectory(root);
    expect(report.fileCount).toBe(2);
    expect(report.totalBytes).toBeGreaterThan(0);
    expect(report.unsupportedFiles).toEqual(["notes.txt"]);
  });
});
