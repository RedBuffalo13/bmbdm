import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

// Renders multi-angle review previews for a built asset .blend.
// Usage: node tools/baku-authoring/render-preview-views.mjs <suit|creatures>
const projectRoot = resolve(fileURLToPath(new URL("../../", import.meta.url)));
const bakuBin = process.env.BAKU_BIN ?? "F:/Baku/bin/ba.exe";
const target = process.argv[2] ?? "suit";

const configs = {
  suit: {
    blend: "assets/source/player-suit.blend",
    lighting: "tools/baku-authoring/scripts/player-suit-preview-lighting.js",
    width: 480,
    height: 640,
    transparent: true,
    views: [
      { name: "front", location: [2.7, 3.8, 2.15], target: [0, 0, 0.95], lens: 58 },
      { name: "back", location: [-2.4, -3.6, 2.3], target: [0, 0, 0.95], lens: 58 },
      { name: "closeup", location: [1.05, 1.55, 1.8], target: [0, 0, 1.42], lens: 60 },
      { name: "hand", location: [1.05, 1.15, 0.95], target: [0.33, 0.01, 0.74], lens: 62 },
      { name: "boot", location: [0.95, 1.0, 0.45], target: [0.115, 0.03, 0.1], lens: 62 },
      { name: "legs", location: [1.5, 2.2, 0.75], target: [0, 0, 0.48], lens: 58 },
      { name: "arms", location: [1.6, 1.9, 1.3], target: [0.22, 0, 1.05], lens: 58 },
      { name: "side", location: [3.6, 0.4, 1.6], target: [0, 0, 0.9], lens: 58 },
    ],
  },
  creatures: {
    blend: "assets/source/reactor-creatures.blend",
    lighting: "tools/baku-authoring/scripts/reactor-creatures-preview-lighting.js",
    width: 960,
    height: 540,
    transparent: false,
    views: [
      { name: "front", location: [2.35, 9.4, 4.2], target: [2.35, -0.05, 0.65], lens: 46 },
      { name: "simple-closeup", location: [0.4, 3.4, 1.6], target: [0, 0.1, 0.6], lens: 50 },
      { name: "slime-closeup", location: [2.3, 3.2, 1.3], target: [2.1, -0.2, 0.3], lens: 50 },
      { name: "brood-closeup", location: [4.9, 4.6, 2.4], target: [4.7, 0.1, 0.9], lens: 50 },
    ],
  },
};

const config = configs[target];
if (!config) throw new Error(`unknown preview target: ${target}`);

function forwardSlashes(path) {
  return path.replaceAll("\\", "/");
}

function run(args, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const result = spawnSync(bakuBin, args, { cwd: projectRoot, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
    if (result.status === 0) return result.stdout.trim();
    const retryable = result.stdout.includes('"retryable":true');
    if (!retryable || attempt === retries) {
      throw new Error(`Baku command failed (${result.status}): ${args.join(" ")}\n${result.stdout}\n${result.stderr}`);
    }
  }
  throw new Error("unreachable");
}

const session = `bmbdm-preview-views-${process.pid}`;
const globalArgs = ["--session", session, "--no-default-extensions"];
const outputDir = join(projectRoot, "assets/previews/views", target);
mkdirSync(outputDir, { recursive: true });

try {
  run([...globalArgs, "session.open", "--json", JSON.stringify({ path: forwardSlashes(join(projectRoot, config.blend)) })]);
  run([
    ...globalArgs,
    "script.run",
    "--json",
    JSON.stringify({
      path: forwardSlashes(join(projectRoot, config.lighting)),
      root: forwardSlashes(projectRoot),
      timeout_ms: 30000,
      params: {},
    }),
  ]);
  for (const view of config.views) {
    const path = join(outputDir, `${target}-${view.name}.png`);
    run([
      ...globalArgs,
      "render.frame",
      "--json",
      JSON.stringify({
        preset: "eevee_fast",
        path: forwardSlashes(path),
        width: config.width,
        height: config.height,
        film_transparent: config.transparent,
        attach: "none",
        view: { location: view.location, target: view.target, lens: view.lens },
      }),
    ]);
    console.log(`rendered ${path}`);
  }
} finally {
  run([...globalArgs, "session.shutdown"]);
}
