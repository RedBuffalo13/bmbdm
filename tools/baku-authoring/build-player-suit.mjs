import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const projectRoot = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const bakuBin = process.env.BAKU_BIN ?? "F:/Baku/bin/ba.exe";
const session = `bmbdm-player-suit-${process.pid}`;
const scriptPath = join(projectRoot, "tools/baku-authoring/scripts/player-suit.js");
const lightingScriptPath = join(projectRoot, "tools/baku-authoring/scripts/player-suit-preview-lighting.js");
const glbOutput = join(projectRoot, "assets/generated/runtime/player-suit.glb");
const glbRawOutput = join(projectRoot, "tmp/baku-authoring/player-suit.raw.glb");
const glbStageOutput = join(projectRoot, "tmp/baku-authoring/player-suit.glb");
const blendOutput = join(projectRoot, "assets/source/player-suit.blend");
const previewOutput = join(projectRoot, "assets/previews/player-suit.png");

function forwardSlashes(path) {
  return path.replaceAll("\\", "/");
}

function run(args, { quiet = false } = {}) {
  let result;
  for (let attempt = 0; attempt <= 2; attempt += 1) {
    result = spawnSync(bakuBin, args, {
      cwd: projectRoot,
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
    });
    if (result.status === 0 || !result.stdout.includes('"retryable":true')) break;
  }
  if (result.status !== 0) {
    throw new Error(
      `Baku command failed (${result.status}): ${args.join(" ")}\n${result.stdout}\n${result.stderr}`,
    );
  }
  if (!quiet && result.stdout.trim()) console.log(result.stdout.trim());
  return result.stdout.trim();
}

if (!existsSync(bakuBin)) {
  throw new Error(`Baku executable not found at ${bakuBin}; set BAKU_BIN to the portable ba.exe path`);
}

mkdirSync(dirname(glbOutput), { recursive: true });
mkdirSync(dirname(glbStageOutput), { recursive: true });
mkdirSync(dirname(blendOutput), { recursive: true });
mkdirSync(dirname(previewOutput), { recursive: true });
rmSync(glbOutput, { force: true });
rmSync(glbStageOutput, { force: true });
rmSync(glbRawOutput, { force: true });
rmSync(blendOutput, { force: true });
rmSync(previewOutput, { force: true });

const globalArgs = ["--session", session, "--no-default-extensions"];
try {
  run([
    ...globalArgs,
    "session.reset",
    "--width",
    "480",
    "--height",
    "640",
    "--samples",
    "4",
  ], { quiet: true });

  const output = run([
    ...globalArgs,
    "script.run",
    "--json",
    JSON.stringify({
      path: forwardSlashes(scriptPath),
      root: forwardSlashes(projectRoot),
      timeout_ms: 900000,
      params: {
        output: forwardSlashes(glbRawOutput),
        blendOutput: forwardSlashes(blendOutput),
        textureRoot: forwardSlashes(join(projectRoot, "assets/generated/textures/suit")),
      },
    }),
  ], { quiet: true });

  const receipt = JSON.parse(output);
  const result = receipt.result ?? {};
  console.log(
    `player-suit.glb exported: ${result.triangles ?? "?"} triangles, ` +
      `${result.vertices ?? "?"} vertices, ${result.bytes ?? "?"} bytes`,
  );
  if ((result.nonManifoldEdges ?? 0) !== 0 || (result.degenerateTriangles ?? 0) !== 0) {
    throw new Error("player suit export failed geometry QA");
  }
  const compressed = spawnSync("py", ["-X", "utf8", join(projectRoot, "scripts/compress_glb_textures.py"), glbRawOutput, glbStageOutput], {
    cwd: projectRoot,
    encoding: "utf8",
  });
  if (compressed.status !== 0) throw new Error(`texture compression failed (${compressed.status})\n${compressed.stdout}\n${compressed.stderr}`);
  console.log(compressed.stdout.trim());
  copyFileSync(glbStageOutput, glbOutput);

  run([
    ...globalArgs,
    "script.run",
    "--json",
    JSON.stringify({
      path: forwardSlashes(lightingScriptPath),
      root: forwardSlashes(projectRoot),
      timeout_ms: 30000,
      params: {},
    }),
  ], { quiet: true });

  const renderOutput = run([
    ...globalArgs,
    "render.frame",
    "--json",
    JSON.stringify({
      preset: "eevee_fast",
      path: forwardSlashes(previewOutput),
      width: 480,
      height: 640,
      film_transparent: true,
      attach: "none",
      view: {
        location: [2.7, 3.8, 2.15],
        target: [0, 0, 0.95],
        lens: 58,
      },
    }),
  ], { quiet: true });
  const render = JSON.parse(renderOutput);
  console.log(`player-suit preview rendered: ${render.width}x${render.height}, ${render.bytes} bytes`);
} finally {
  run([...globalArgs, "session.shutdown"], { quiet: true });
}
