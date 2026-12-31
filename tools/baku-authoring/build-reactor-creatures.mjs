import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const projectRoot = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const bakuBin = process.env.BAKU_BIN ?? "F:/Baku/bin/ba.exe";
const session = `bmbdm-reactor-creatures-${process.pid}`;
const scriptPath = join(projectRoot, "tools/baku-authoring/scripts/reactor-creatures.js");
const lightingScriptPath = join(projectRoot, "tools/baku-authoring/scripts/reactor-creatures-preview-lighting.js");
const glbOutput = join(projectRoot, "assets/generated/runtime/reactor-creatures.glb");
const glbRawOutput = join(projectRoot, "tmp/baku-authoring/reactor-creatures.raw.glb");
const glbStageOutput = join(projectRoot, "tmp/baku-authoring/reactor-creatures.glb");
const blendOutput = join(projectRoot, "assets/source/reactor-creatures.blend");
const previewOutput = join(projectRoot, "assets/previews/reactor-creatures.png");

function forwardSlashes(path) {
  return path.replaceAll("\\", "/");
}

function run(args, { quiet = false } = {}) {
  const result = spawnSync(bakuBin, args, {
    cwd: projectRoot,
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
  });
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
rmSync(glbRawOutput, { force: true });
rmSync(glbStageOutput, { force: true });
rmSync(blendOutput, { force: true });
rmSync(previewOutput, { force: true });

const globalArgs = ["--session", session, "--no-default-extensions"];
try {
  run([
    ...globalArgs,
    "session.reset",
    "--width",
    "960",
    "--height",
    "540",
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
        textureRoot: forwardSlashes(join(projectRoot, "assets/generated/textures/creatures")),
      },
    }),
  ], { quiet: true });

  const receipt = JSON.parse(output);
  const result = receipt.result ?? {};
  console.log(
    `reactor-creatures.glb exported: ${result.triangles ?? "?"} triangles, ` +
      `${result.vertices ?? "?"} vertices, ${result.bytes ?? "?"} bytes`,
  );
  if ((result.nonManifoldEdges ?? 0) !== 0 || (result.degenerateTriangles ?? 0) !== 0) {
    throw new Error("reactor creatures export failed geometry QA");
  }
  const compressed = spawnSync("py", ["-X", "utf8", join(projectRoot, "scripts/compress_glb_textures.py"), glbRawOutput, glbStageOutput], {
    cwd: projectRoot,
    encoding: "utf8",
  });
  if (compressed.status !== 0) throw new Error(`texture compression failed (${compressed.status})
${compressed.stdout}
${compressed.stderr}`);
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
      width: 960,
      height: 540,
      film_transparent: false,
      attach: "none",
      view: {
        location: [2.35, 9.4, 4.2],
        target: [2.35, -0.05, 0.65],
        lens: 46,
      },
    }),
  ], { quiet: true });
  const render = JSON.parse(renderOutput);
  console.log(`reactor-creatures preview rendered: ${render.width}x${render.height}, ${render.bytes} bytes`);
} finally {
  run([...globalArgs, "session.shutdown"], { quiet: true });
}
