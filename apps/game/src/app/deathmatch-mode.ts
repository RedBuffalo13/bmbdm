import { DEATHMATCH_RULESET, type Vec2 } from "@bmbdm/game-core";
import { REACTOR_DEATHMATCH_ARENA_V0, validateDeathmatchArenaDefinition } from "@bmbdm/maps";
import {
  PLAYER_ACCENTS,
  type DeathmatchSnapshotState,
  type RosterEntry,
  type SuitAccent,
} from "@bmbdm/net-protocol";
import { AudioDirector } from "../audio/audio-director.js";
import { exposeDebugHandle } from "./debug-handle.js";
import { createInputSource } from "../input/create-input-source.js";
import type { InputFrame, InputKind } from "../input/input-source.js";
import { DeathmatchSocket, type DeathmatchConnectionState } from "../net/deathmatch-socket.js";
import { LocalMotionPredictor } from "../net/local-motion-predictor.js";
import { PerfMonitor } from "./perf-monitor.js";
import { PerfOverlay } from "./perf-overlay.js";
import { SnapshotInterpolator } from "../net/snapshot-interpolator.js";
import { loadPlayerSuitFactory } from "../render/player-suit-glb.js";
import { createPlayerSuitModel } from "../render/player-suit-model.js";
import { loadReactorCreatureFactory, type ReactorCreatureFactory } from "../render/reactor-creatures-glb.js";
import { loadReactorPropFactory, type ReactorPropFactory } from "../render/reactor-props-glb.js";
import {
  ReactorRenderer,
  type PlayerSuitFactory,
  type RendererPlayerSuitState,
  type RendererWorldState,
} from "../render/reactor-renderer.js";
import { accentColor, DeathmatchHud } from "../ui/deathmatch-hud.js";

export interface DeathmatchModeOptions {
  serverUrl: string;
  playerName: string;
  inputKind?: InputKind;
  roomCode?: string;
  onRoomJoined?: (roomCode: string) => void;
}

const IDLE_FRAME: InputFrame = Object.freeze({ moveX: 0, moveY: 0, placeBomb: false, sprint: false });

function spawnPosition(slot: number | null): Vec2 {
  const spawn = REACTOR_DEATHMATCH_ARENA_V0.playerSpawns[slot ?? 0] ?? { x: 1, y: 1 };
  return { x: spawn.x + 0.5, y: spawn.y + 0.5 };
}

function rendererWorldState(state: DeathmatchSnapshotState): RendererWorldState {
  return {
    softBlocks: state.softBlocks,
    bombs: state.bombs,
    explosions: state.explosions,
    enemies: state.enemies,
    powerups: state.powerups,
    exit: null,
  };
}

function accentForSlot(roster: readonly RosterEntry[], slot: number): SuitAccent {
  return roster.find((entry) => entry.slot === slot)?.accent ?? PLAYER_ACCENTS[slot] ?? "cyan";
}

export function createDeathmatchMode(root: HTMLElement, options: DeathmatchModeOptions): void {
  const loading = document.createElement("div");
  loading.className = "deathmatch-loading";
  loading.textContent = "Загрузка скафандров и модулей реактора…";
  root.append(loading);

  void Promise.all([
    loadPlayerSuitFactory().catch((error: unknown) => {
      console.warn("player suit GLB unavailable; using procedural fallback", error);
      return createPlayerSuitModel;
    }),
    loadReactorPropFactory().catch((error: unknown) => {
      console.warn("reactor prop GLB unavailable; using procedural fallback", error);
      return undefined;
    }),
    loadReactorCreatureFactory().catch((error: unknown) => {
      console.warn("reactor creature GLB unavailable; using procedural fallback", error);
      return undefined;
    }),
  ]).then(([suitFactory, propFactory, creatureFactory]) => {
    loading.remove();
    startDeathmatchMode(root, options, suitFactory, propFactory, creatureFactory);
  });
}

function startDeathmatchMode(
  root: HTMLElement,
  options: DeathmatchModeOptions,
  suitFactory: PlayerSuitFactory,
  propFactory?: ReactorPropFactory,
  creatureFactory?: ReactorCreatureFactory,
): void {
  const mapErrors = validateDeathmatchArenaDefinition(REACTOR_DEATHMATCH_ARENA_V0);
  if (mapErrors.length > 0) throw new Error(`invalid deathmatch arena: ${mapErrors.join("; ")}`);

  const renderer = new ReactorRenderer(root, REACTOR_DEATHMATCH_ARENA_V0, suitFactory, propFactory, creatureFactory);
  const input = createInputSource(options.inputKind ?? "keyboard", renderer.canvas, root);
  const hud = new DeathmatchHud(root);
  const audio = new AudioDirector();
  const crosshair = document.createElement("div");
  crosshair.className = "crosshair";
  root.append(crosshair);

  const queueOverlay = document.createElement("div");
  queueOverlay.className = "deathmatch-queue";
  queueOverlay.hidden = true;
  root.append(queueOverlay);

  const setQueuePosition = (position: number | null): void => {
    queueOverlay.hidden = position === null;
    if (position !== null) queueOverlay.textContent = `SERVER FULL · IN QUEUE · POSITION ${position}`;
  };

  const interpolator = new SnapshotInterpolator();
  const perfMonitor = new PerfMonitor();
  const debugMode = new URLSearchParams(window.location.search).get("debug") === "1";
  const perfOverlay = new PerfOverlay(root, debugMode);
  exposeDebugHandle({
    input,
    state: () => interpolator.sample(performance.now()) ?? interpolator.latest(),
    localSlot: () => localSlot,
    perf: () => perfMonitor.report(renderer.renderStats().drawCalls, renderer.renderStats().triangles),
  });
  let predictor: LocalMotionPredictor | null = null;
  let localSlot: number | null = null;
  let roster: RosterEntry[] = [];
  let rendererBuilt = false;
  let connectionState: DeathmatchConnectionState = "connecting";
  let connectionDetail: string | undefined;
  let pingMs: number | null = null;

  const socket = new DeathmatchSocket(options.serverUrl, options.playerName, {
    onWelcome(message) {
      if (
        message.mapId !== REACTOR_DEATHMATCH_ARENA_V0.id ||
        message.mapVersion !== REACTOR_DEATHMATCH_ARENA_V0.version
      ) {
        connectionState = "error";
        connectionDetail = "arena-version-mismatch";
        socket.close();
        return;
      }

      setQueuePosition(null);
      localSlot = message.playerSlot;
      roster = message.roster;
      hud.setRoomCode(message.room);
      options.onRoomJoined?.(message.room);
      predictor = new LocalMotionPredictor(REACTOR_DEATHMATCH_ARENA_V0.layout, message.playerSlot);
      const local = message.state.players.find((player) => player.slot === message.playerSlot);
      if (local) predictor.observeAuthoritative(local);
      interpolator.clear();
      interpolator.add(message.state);
      renderer.build(rendererWorldState(message.state), local?.position ?? spawnPosition(localSlot));
      rendererBuilt = true;
    },
    onSnapshot(state, events) {
      interpolator.add(state);
      const local = state.players.find((player) => player.slot === localSlot);
      if (local && predictor) predictor.observeAuthoritative(local);
      audio.handleEvents(events);
    },
    onPlayerJoined(player) {
      roster = [...roster.filter((entry) => entry.slot !== player.slot), player].sort(
        (a, b) => a.slot - b.slot,
      );
    },
    onPlayerLeft(slot) {
      roster = roster.filter((entry) => entry.slot !== slot);
    },
    onPong(clientTime) {
      pingMs = performance.now() - clientTime;
    },
    onQueued(position) {
      setQueuePosition(position);
    },
    onConnectionState(state, detail) {
      connectionState = state;
      connectionDetail = detail;
    },
  }, options.roomCode);
  socket.connect();

  window.addEventListener("keydown", (event) => {
    if (event.code !== "Enter" && event.code !== "NumpadEnter") return;
    const latest = interpolator.latest();
    if (latest?.status === "waiting-ready" && connectionState === "connected") {
      socket.sendReady();
    }
  });

  const pingInterval = window.setInterval(() => {
    socket.sendPing(performance.now());
  }, 2000);
  window.addEventListener("beforeunload", () => {
    window.clearInterval(pingInterval);
    socket.close();
  }, { once: true });

  const fixedDt = 1 / DEATHMATCH_RULESET.tickRate;
  let accumulator = 0;
  let previousTime = performance.now();
  let wasRunning = false;
  let overlayFrameSkip = 0;

  function localVisualPosition(state: DeathmatchSnapshotState): Vec2 {
    const predicted = predictor?.position();
    if (predicted) return predicted;
    const local = state.players.find((player) => player.slot === localSlot);
    return local?.position ?? spawnPosition(localSlot);
  }

  function playerSuitStates(state: DeathmatchSnapshotState): RendererPlayerSuitState[] {
    const predicted = predictor?.position();
    return state.players.map((player) => {
      const isLocal = player.slot === localSlot;
      return {
        slot: player.slot,
        position: isLocal && predicted ? predicted : player.position,
        yaw: isLocal ? input.yaw : player.yaw,
        alive: player.alive,
        spawnProtectionTicks: player.spawnProtectionTicks,
        accentColor: accentColor(accentForSlot(roster, player.slot)),
      };
    });
  }

  function frame(now: number): void {
    const elapsed = Math.min(0.1, (now - previousTime) / 1000);
    perfMonitor.recordFrame(now - previousTime);
    previousTime = now;
    input.update?.(elapsed);
    const engaged = input.engaged;
    const latest = interpolator.latest();

    const control = engaged && connectionState === "connected" ? input.sample() : IDLE_FRAME;

    if (predictor && latest) {
      predictor.advance(elapsed, control, latest);
    }

    if (connectionState === "connected") {
      accumulator += elapsed;
      while (accumulator >= fixedDt) {
        socket.sendInput(control, input.yaw);
        accumulator -= fixedDt;
      }
    } else {
      accumulator = 0;
    }

    const sampled = interpolator.sample(now) ?? latest;
    if (rendererBuilt && sampled) {
      const cameraPosition = localVisualPosition(sampled);
      renderer.syncPlayerSuits(playerSuitStates(sampled), localSlot, now / 1000);
      renderer.sync(rendererWorldState(sampled), cameraPosition, input.yaw, input.pitch);
      audio.update(
        {
          tick: sampled.tick,
          running: sampled.status === "running",
          bombs: sampled.bombs,
          enemies: sampled.enemies,
          listenerPosition: cameraPosition,
        },
        input.yaw,
      );
    }

    hud.update({
      state: sampled,
      localSlot,
      roster,
      tickRate: DEATHMATCH_RULESET.tickRate,
      connectionState,
      connectionDetail,
      pointerLocked: engaged,
      pingMs,
    });

    const running = sampled?.status === "running";
    if (wasRunning && !running && connectionState === "connected") {
      const stats = renderer.renderStats();
      socket.sendPerfReport(perfMonitor.report(stats.drawCalls, stats.triangles));
    }
    wasRunning = running;

    overlayFrameSkip = (overlayFrameSkip + 1) % 10;
    if (overlayFrameSkip === 0) {
      const stats = renderer.renderStats();
      perfOverlay.update(perfMonitor.stats(), stats.drawCalls, stats.triangles);
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
