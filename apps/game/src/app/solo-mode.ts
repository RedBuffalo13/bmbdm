import { CLASSIC_RULESET, GameSimulation } from "@bmbdm/game-core";
import {
  REACTOR_SERVICE_DECK_V0,
  randomizeReactorMapPopulation,
  rollPopulationSeed,
  validateMapDefinition,
} from "@bmbdm/maps";
import { AudioDirector } from "../audio/audio-director.js";
import { exposeDebugHandle } from "./debug-handle.js";
import { PerfMonitor } from "./perf-monitor.js";
import { PerfOverlay } from "./perf-overlay.js";
import { createInputSource } from "../input/create-input-source.js";
import type { InputKind } from "../input/input-source.js";
import { loadReactorCreatureFactory, type ReactorCreatureFactory } from "../render/reactor-creatures-glb.js";
import { loadReactorPropFactory, type ReactorPropFactory } from "../render/reactor-props-glb.js";
import { ReactorRenderer } from "../render/reactor-renderer.js";
import { Hud } from "../ui/hud.js";

export interface SoloModeOptions {
  inputKind?: InputKind;
}

export function createSoloMode(root: HTMLElement, options: SoloModeOptions = {}): void {
  const loading = document.createElement("div");
  loading.className = "deathmatch-loading";
  loading.textContent = "Загрузка модулей реактора…";
  root.append(loading);

  void Promise.all([
    loadReactorPropFactory().catch((error: unknown) => {
      console.warn("reactor prop GLB unavailable; using procedural fallback", error);
      return undefined;
    }),
    loadReactorCreatureFactory().catch((error: unknown) => {
      console.warn("reactor creature GLB unavailable; using procedural fallback", error);
      return undefined;
    }),
  ]).then(([propFactory, creatureFactory]) => {
    loading.remove();
    startSoloMode(root, propFactory, creatureFactory, options.inputKind ?? "keyboard");
  });
}

function startSoloMode(
  root: HTMLElement,
  propFactory: ReactorPropFactory | undefined,
  creatureFactory: ReactorCreatureFactory | undefined,
  inputKind: InputKind,
): void {
  const mapErrors = validateMapDefinition(REACTOR_SERVICE_DECK_V0);
  if (mapErrors.length > 0) throw new Error(`invalid reactor map: ${mapErrors.join("; ")}`);

  function rollSoloMap() {
    const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, rollPopulationSeed());
    return validateMapDefinition(randomized).length === 0 ? randomized : REACTOR_SERVICE_DECK_V0;
  }

  let simulation = new GameSimulation(rollSoloMap());
  const renderer = new ReactorRenderer(root, REACTOR_SERVICE_DECK_V0, undefined, propFactory, creatureFactory);
  const input = createInputSource(inputKind, renderer.canvas, root);
  const perfMonitor = new PerfMonitor();
  const debugMode = new URLSearchParams(window.location.search).get("debug") === "1";
  const perfOverlay = new PerfOverlay(root, debugMode);
  exposeDebugHandle({
    input,
    state: () => simulation.state,
    perf: () => perfMonitor.report(renderer.renderStats().drawCalls, renderer.renderStats().triangles),
  });
  const hud = new Hud(root);
  const audio = new AudioDirector();
  const crosshair = document.createElement("div");
  crosshair.className = "crosshair";
  root.append(crosshair);

  const fixedDt = 1 / CLASSIC_RULESET.tickRate;
  let accumulator = 0;
  let previousTime = performance.now();
  let overlayFrameSkip = 0;

  function reset(): void {
    simulation = new GameSimulation(rollSoloMap());
    renderer.build(simulation.state, simulation.state.player.position);
    audio.reset();
    accumulator = 0;
  }

  const warpTicks = Number(new URLSearchParams(window.location.search).get("warp") ?? "0");
  if (Number.isInteger(warpTicks) && warpTicks > 0 && warpTicks <= 20000) {
    for (let index = 0; index < warpTicks; index += 1) {
      simulation.step({ moveX: 0, moveY: 0, placeBomb: false, sprint: false });
    }
  }
  renderer.build(simulation.state, simulation.state.player.position);

  function frame(now: number): void {
    const elapsed = Math.min(0.1, (now - previousTime) / 1000);
    perfMonitor.recordFrame(now - previousTime);
    previousTime = now;
    if (input.consumeRestart()) reset();
    input.update?.(elapsed);
    const engaged = input.engaged;
    accumulator = engaged ? accumulator + elapsed : 0;

    while (accumulator >= fixedDt) {
      const control = input.sample();
      const events = simulation.step({
        moveX: control.moveX,
        moveY: control.moveY,
        placeBomb: control.placeBomb,
        sprint: control.sprint,
      });
      audio.handleEvents(events);
      accumulator -= fixedDt;
    }

    audio.update(
      {
        tick: simulation.state.tick,
        running: simulation.state.status === "running",
        bombs: simulation.state.bombs,
        enemies: simulation.state.enemies,
        listenerPosition: simulation.state.player.position,
      },
      input.yaw,
    );
    renderer.sync(simulation.state, simulation.state.player.position, input.yaw, input.pitch);
    hud.update(simulation.state, engaged);
    overlayFrameSkip = (overlayFrameSkip + 1) % 10;
    if (overlayFrameSkip === 0) {
      const stats = renderer.renderStats();
      perfOverlay.update(perfMonitor.stats(), stats.drawCalls, stats.triangles);
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
