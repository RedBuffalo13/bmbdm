import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const projectRoot = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const bakuBin = process.env.BAKU_BIN ?? "F:/Baku/bin/ba.exe";
const session = `bmbdm-reactor-props-${process.pid}`;
const scriptPath = join(projectRoot, "tools/baku-authoring/scripts/reactor-props.js");
const lightingScriptPath = join(projectRoot, "tools/baku-authoring/scripts/reactor-props-preview-lighting.js");
const glbOutput = join(projectRoot, "assets/generated/runtime/reactor-props.glb");
const glbStageOutput = join(projectRoot, "tmp/baku-authoring/reactor-props.glb");
const blendOutput = join(projectRoot, "assets/source/reactor-props.blend");
const previewOutput = join(projectRoot, "assets/previews/reactor-props.png");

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
      timeout_ms: 120000,
      params: {
        output: forwardSlashes(glbStageOutput),
        blendOutput: forwardSlashes(blendOutput),
      },
    }),
  ], { quiet: true });

  const receipt = JSON.parse(output);
  const result = receipt.result ?? {};
  console.log(
    `reactor-props.glb exported: ${result.triangles ?? "?"} triangles, ` +
      `${result.vertices ?? "?"} vertices, ${result.bytes ?? "?"} bytes`,
  );
  if ((result.nonManifoldEdges ?? 0) !== 0 || (result.degenerateTriangles ?? 0) !== 0) {
    throw new Error("reactor props export failed geometry QA");
  }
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
      film_transparent: true,
      attach: "none",
      view: {
        location: [5, 14.5, 7.2],
        target: [5, 1.55, 0.5],
        lens: 42,
      },
    }),
  ], { quiet: true });
  const render = JSON.parse(renderOutput);
  console.log(`reactor-props preview rendered: ${render.width}x${render.height}, ${render.bytes} bytes`);
} finally {
  run([...globalArgs, "session.shutdown"], { quiet: true });
}
