import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { gzipSync } from "node:zlib";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const outputRoot = join(repoRoot, "tmp", "deploy");
const bundleRoot = join(outputRoot, "bmbdm-deploy");
const archivePath = join(outputRoot, "bmbdm-deploy.tar.gz");

function requirePath(path) {
  if (!existsSync(path)) throw new Error(`required build artifact missing: ${relative(repoRoot, path)}`);
}

function copy(source, target) {
  requirePath(source);
  mkdirSync(dirname(target), { recursive: true });
  cpSync(source, target, { recursive: true });
}

function scanFiles(root) {
  const entries = [];
  function visit(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile()) entries.push(path);
    }
  }
  visit(root);
  return entries;
}

const COMPRESSIBLE_EXTENSIONS = new Set([
  ".css",
  ".glb",
  ".html",
  ".js",
  ".json",
  ".map",
  ".svg",
  ".wasm",
]);

function writeCompressedAssets(publicRoot) {
  let count = 0;
  let compressedBytes = 0;
  for (const path of scanFiles(publicRoot)) {
    if (!COMPRESSIBLE_EXTENSIONS.has(extname(path).toLowerCase())) continue;
    const compressed = gzipSync(readFileSync(path));
    writeFileSync(`${path}.gz`, compressed);
    count += 1;
    compressedBytes += compressed.length;
  }
  return { count, compressedBytes };
}

rmSync(bundleRoot, { recursive: true, force: true });
rmSync(archivePath, { force: true });
mkdirSync(bundleRoot, { recursive: true });

copy(join(repoRoot, "apps/server/package.json"), join(bundleRoot, "server/package.json"));
copy(join(repoRoot, "apps/server/dist"), join(bundleRoot, "server/dist"));
copy(join(repoRoot, "apps/game/dist"), join(bundleRoot, "public"));

for (const packageName of ["game-core", "maps", "net-protocol"]) {
  const sourceRoot = join(repoRoot, "node_modules/@bmbdm", packageName);
  const targetRoot = join(bundleRoot, "server/node_modules/@bmbdm", packageName);
  copy(join(sourceRoot, "package.json"), join(targetRoot, "package.json"));
  copy(join(sourceRoot, "dist"), join(targetRoot, "dist"));
}
copy(join(repoRoot, "node_modules/ws"), join(bundleRoot, "server/node_modules/ws"));
const compression = writeCompressedAssets(join(bundleRoot, "public"));

const files = scanFiles(bundleRoot);
if (files.length === 0) throw new Error("deployment bundle is empty");
const bytes = files.reduce((total, path) => total + statSync(path).size, 0);

const tar = spawnSync("tar", ["-czf", "bmbdm-deploy.tar.gz", "bmbdm-deploy"], {
  cwd: outputRoot,
  stdio: "inherit",
});
if (tar.error) throw tar.error;
if (tar.status !== 0) throw new Error(`tar exited with status ${tar.status}`);

console.log(JSON.stringify({
  archive: relative(repoRoot, archivePath),
  archiveBytes: statSync(archivePath).size,
  bundle: relative(repoRoot, bundleRoot),
  compressedAssetBytes: compression.compressedBytes,
  compressedAssetCount: compression.count,
  fileCount: files.length,
  uncompressedBytes: bytes,
}, null, 2));
