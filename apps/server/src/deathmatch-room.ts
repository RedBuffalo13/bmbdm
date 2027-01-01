import {
  DEATHMATCH_RULESET,
  DeathmatchSimulation,
  type DeathmatchMapRuntime,
  type DeathmatchRuleset,
  type PlayerInput,
} from "@bmbdm/game-core";
import {
  REACTOR_DEATHMATCH_ARENA_V0,
  randomizeDeathmatchArenaPopulation,
  rollPopulationSeed,
} from "@bmbdm/maps";
import { randomBytes } from "node:crypto";
import {
  MAX_ROOM_PLAYERS,
  PLAYER_ACCENTS,
  RECONNECT_GRACE_TICKS,
  ROUND_READY_TIMEOUT_TICKS,
  sanitizePlayerName,
  type DeathmatchSnapshotState,
  type RoomEvent,
  type RosterEntry,
} from "@bmbdm/net-protocol";

interface PlayerRecord {
  slot: number;
  name: string;
  inputSeq: number;
  input: PlayerInput;
  placeBombPending: boolean;
  lastInputTick: number;
  yaw: number;
  connected: boolean;
  reconnectToken: string;
  disconnectTicks: number;
  ready: boolean;
}

function generateToken(): string {
  return randomBytes(16).toString("hex");
}

const IDLE_INPUT: PlayerInput = Object.freeze({ moveX: 0, moveY: 0, placeBomb: false, sprint: false });
const INPUT_TIMEOUT_TICKS = 15;

interface RoundStats {
  startTick: number;
  bombs: number;
  powerups: number;
  deathsBlast: number;
  deathsMonster: number;
  deathsSelf: number;
  peakPlayers: number;
}

function freshRoundStats(): RoundStats {
  return { startTick: 0, bombs: 0, powerups: 0, deathsBlast: 0, deathsMonster: 0, deathsSelf: 0, peakPlayers: 0 };
}

export class DeathmatchRoom {
  private simulation: DeathmatchSimulation;
  private readonly players = new Map<number, PlayerRecord>();
  private readonly map: DeathmatchMapRuntime;
  private readonly rules: DeathmatchRuleset;
  private readonly roundResetTicks: number;
  private roomTick = 0;
  private label = "????";
  private stats = freshRoundStats();
  private readonly expiredSlots: number[] = [];
  private readyWaitTicks = 0;

  constructor(
    map: DeathmatchMapRuntime = REACTOR_DEATHMATCH_ARENA_V0,
    rules: DeathmatchRuleset = DEATHMATCH_RULESET,
    roundResetTicks = ROUND_READY_TIMEOUT_TICKS,
    private readonly log: (line: string) => void = console.log,
  ) {
    this.map = map;
    this.rules = rules;
    this.roundResetTicks = roundResetTicks;
    this.simulation = this.createSimulation();
  }

  setLabel(label: string): void {
    this.label = label;
  }

  addPlayer(rawName: string): RosterEntry | null {
    const slot = this.firstFreeSlot();
    if (slot === null) return null;
    const name = sanitizePlayerName(rawName, `Player ${slot + 1}`);
    if (!this.simulation.addPlayer(slot)) return null;
    this.players.set(slot, {
      slot,
      name,
      inputSeq: 0,
      input: { ...IDLE_INPUT },
      placeBombPending: false,
      lastInputTick: this.roomTick,
      yaw: 0,
      connected: true,
      reconnectToken: generateToken(),
      disconnectTicks: 0,
      ready: false,
    });
    this.stats.peakPlayers = Math.max(this.stats.peakPlayers, this.players.size);
    return this.rosterEntry(slot, name);
  }

  removePlayer(slot: number): boolean {
    const removed = this.players.delete(slot);
    this.simulation.removePlayer(slot);
    if (this.players.size === 0) this.resetEmpty();
    return removed;
  }

  playerToken(slot: number): string | null {
    return this.players.get(slot)?.reconnectToken ?? null;
  }

  markDisconnected(slot: number): boolean {
    const player = this.players.get(slot);
    if (!player) return false;
    player.connected = false;
    player.disconnectTicks = 0;
    player.ready = false;
    return true;
  }

  disconnectedSlotForToken(token: string): number | null {
    for (const player of this.players.values()) {
      if (!player.connected && player.reconnectToken === token) return player.slot;
    }
    return null;
  }

  reconnect(slot: number): string | null {
    const player = this.players.get(slot);
    if (!player || player.connected) return null;
    player.connected = true;
    player.disconnectTicks = 0;
    player.reconnectToken = generateToken();
    player.lastInputTick = this.roomTick;
    player.inputSeq = 0;
    player.input = { ...IDLE_INPUT };
    player.placeBombPending = false;
    return player.reconnectToken;
  }

  markReady(slot: number): boolean {
    const player = this.players.get(slot);
    if (!player || !player.connected) return false;
    player.ready = true;
    return true;
  }

  connectedCount(): number {
    let count = 0;
    for (const player of this.players.values()) if (player.connected) count += 1;
    return count;
  }

  /** Slots whose reconnect grace expired since the previous drain. */
  drainExpiredSlots(): number[] {
    return this.expiredSlots.splice(0, this.expiredSlots.length);
  }

  setInput(slot: number, seq: number, input: PlayerInput, yaw: number): boolean {
    const player = this.players.get(slot);
    if (!player || seq <= player.inputSeq || !Number.isFinite(yaw)) return false;
    player.inputSeq = seq;
    player.input = {
      moveX: input.moveX,
      moveY: input.moveY,
      placeBomb: false,
      sprint: input.sprint === true,
    };
    if (input.placeBomb) player.placeBombPending = true;
    player.lastInputTick = this.roomTick;
    player.yaw = yaw;
    return true;
  }

  step(): RoomEvent[] {
    if (this.players.size === 0) return [];
    this.roomTick += 1;

    for (const player of [...this.players.values()]) {
      if (player.connected) continue;
      player.disconnectTicks += 1;
      if (player.disconnectTicks >= RECONNECT_GRACE_TICKS) {
        this.expiredSlots.push(player.slot);
        this.players.delete(player.slot);
        this.simulation.removePlayer(player.slot);
      }
    }
    if (this.players.size === 0) {
      this.resetEmpty();
      return [];
    }

    const inputs = new Map<number, PlayerInput>();
    for (const [slot, player] of this.players) {
      const inputFresh = this.roomTick - player.lastInputTick <= INPUT_TIMEOUT_TICKS;
      inputs.set(slot, {
        moveX: inputFresh ? player.input.moveX : 0,
        moveY: inputFresh ? player.input.moveY : 0,
        placeBomb: player.placeBombPending,
        sprint: inputFresh && player.input.sprint,
      });
      player.placeBombPending = false;
    }

    const events: RoomEvent[] = this.simulation.step(inputs);
    for (const event of events) this.accumulate(event);

    if (this.simulation.state.status !== "finished") {
      this.readyWaitTicks = 0;
      return events;
    }

    if (events.some((event) => event.type === "round-finished")) {
      this.logRoundStats();
      this.readyWaitTicks = 0;
      for (const player of this.players.values()) player.ready = false;
      return events;
    }

    this.readyWaitTicks += 1;
    const connected = [...this.players.values()].filter((player) => player.connected);
    const allReady = connected.length > 0 && connected.every((player) => player.ready);
    if (allReady || this.readyWaitTicks >= this.roundResetTicks) {
      events.push(...this.resetRound());
    }
    return events;
  }

  snapshot(): DeathmatchSnapshotState {
    const state = this.simulation.state;
    return {
      tick: state.tick,
      status: state.status === "finished" ? "waiting-ready" : state.status,
      readySlots: [...this.players.values()]
        .filter((player) => player.connected && player.ready)
        .map((player) => player.slot),
      timeRemainingTicks: state.timeRemainingTicks,
      players: state.players.map((player) => ({
        slot: player.slot,
        position: { ...player.position },
        alive: player.alive,
        connected: this.players.get(player.slot)?.connected ?? false,
        respawnTicksRemaining: player.respawnTicksRemaining,
        spawnProtectionTicks: player.spawnProtectionTicks,
        bombCapacity: player.bombCapacity,
        blastRange: player.blastRange,
        speedTilesPerSecond: player.speedTilesPerSecond,
        bombKick: player.bombKick,
        frags: player.frags,
        deaths: player.deaths,
        lastInputSeq: this.players.get(player.slot)?.inputSeq ?? 0,
        yaw: this.players.get(player.slot)?.yaw ?? 0,
      })),
      softBlocks: { ...state.softBlocks },
      bombs: state.bombs.map((bomb) => ({
        id: bomb.id,
        ownerSlot: bomb.ownerSlot,
        tile: { ...bomb.tile },
        remainingTicks: bomb.remainingTicks,
        range: bomb.range,
        passThroughSlots: [...bomb.passThroughSlots],
        kind: bomb.kind,
        sliding: bomb.sliding ? { ...bomb.sliding } : null,
      })),
      explosions: state.explosions.map((explosion) => ({
        id: explosion.id,
        ownerSlot: explosion.ownerSlot,
        tiles: explosion.tiles.map((tile) => ({ ...tile })),
        remainingTicks: explosion.remainingTicks,
        kind: explosion.kind,
      })),
      enemies: state.enemies.map((enemy) => ({
        id: enemy.id,
        type: enemy.type,
        position: { ...enemy.position },
        direction: { ...enemy.direction },
        alive: enemy.alive,
        hitsTaken: enemy.hitsTaken,
        trailTiles: enemy.trailTiles.map((tile) => ({ ...tile })),
      })),
      monsterRespawns: state.monsterRespawns.map((respawn) => ({
        type: respawn.type,
        tile: { ...respawn.tile },
        remainingTicks: respawn.remainingTicks,
      })),
      powerups: state.powerups
        .filter((powerup) => powerup.revealed)
        .map((powerup) => ({
          id: powerup.id,
          type: powerup.type,
          tile: { ...powerup.tile },
        })),
      result: state.result
        ? {
            winnerSlots: [...state.result.winnerSlots],
            highestFrags: state.result.highestFrags,
            draw: state.result.draw,
          }
        : null,
    };
  }

  roster(): RosterEntry[] {
    return [...this.players.values()]
      .sort((a, b) => a.slot - b.slot)
      .map((player) => this.rosterEntry(player.slot, player.name));
  }

  playerCount(): number {
    return this.players.size;
  }

  tick(): number {
    return this.simulation.state.tick;
  }

  private createSimulation(): DeathmatchSimulation {
    const map = randomizeDeathmatchArenaPopulation(this.map, rollPopulationSeed());
    return new DeathmatchSimulation(map, this.rules);
  }

  private firstFreeSlot(): number | null {
    for (let slot = 0; slot < MAX_ROOM_PLAYERS; slot += 1) {
      if (!this.players.has(slot)) return slot;
    }
    return null;
  }

  private rosterEntry(slot: number, name: string): RosterEntry {
    return {
      slot,
      name,
      accent: PLAYER_ACCENTS[slot] ?? "cyan",
    };
  }

  private accumulate(event: RoomEvent): void {
    if (event.type === "bomb-placed") this.stats.bombs += 1;
    if (event.type === "powerup-collected") this.stats.powerups += 1;
    if (event.type === "player-killed") {
      if (event.cause === "monster") this.stats.deathsMonster += 1;
      else if (event.killerSlot === null || event.killerSlot === event.playerSlot) this.stats.deathsSelf += 1;
      else this.stats.deathsBlast += 1;
    }
  }

  private logRoundStats(): void {
    const state = this.simulation.state;
    const durationSec = ((state.tick - this.stats.startTick) / this.rules.tickRate).toFixed(0);
    const frags = state.players.map((player) => player.frags).join(",");
    this.log(
      `[round] ${this.label} duration=${durationSec}s players=${state.players.length} frags=${frags} ` +
      `deathsBlast=${this.stats.deathsBlast} deathsMonster=${this.stats.deathsMonster} deathsSelf=${this.stats.deathsSelf} ` +
      `powerups=${this.stats.powerups} bombs=${this.stats.bombs} peakPlayers=${this.stats.peakPlayers}`,
    );
  }

  private resetRound(): RoomEvent[] {
    const slots = [...this.players.keys()].sort((a, b) => a - b);
    this.simulation = this.createSimulation();
    for (const slot of slots) this.simulation.addPlayer(slot);
    this.readyWaitTicks = 0;
    for (const slot of slots) {
      const player = this.players.get(slot);
      if (player) player.ready = false;
    }
    this.stats = freshRoundStats();
    this.stats.peakPlayers = slots.length;
    return [{ type: "room-reset", tick: this.simulation.state.tick }];
  }

  private resetEmpty(): void {
    this.simulation = this.createSimulation();
    this.readyWaitTicks = 0;
    this.stats = freshRoundStats();
  }
}
