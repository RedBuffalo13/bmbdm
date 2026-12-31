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
import {
  MAX_ROOM_PLAYERS,
  PLAYER_ACCENTS,
  ROUND_RESET_TICKS,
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
}

const IDLE_INPUT: PlayerInput = Object.freeze({ moveX: 0, moveY: 0, placeBomb: false, sprint: false });
const INPUT_TIMEOUT_TICKS = 15;

export class DeathmatchRoom {
  private simulation: DeathmatchSimulation;
  private readonly players = new Map<number, PlayerRecord>();
  private readonly map: DeathmatchMapRuntime;
  private readonly rules: DeathmatchRuleset;
  private readonly roundResetTicks: number;
  private postRoundTicks = 0;
  private roomTick = 0;

  constructor(
    map: DeathmatchMapRuntime = REACTOR_DEATHMATCH_ARENA_V0,
    rules: DeathmatchRuleset = DEATHMATCH_RULESET,
    roundResetTicks = ROUND_RESET_TICKS,
  ) {
    this.map = map;
    this.rules = rules;
    this.roundResetTicks = roundResetTicks;
    this.simulation = this.createSimulation();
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
    });
    return this.rosterEntry(slot, name);
  }

  removePlayer(slot: number): boolean {
    const removed = this.players.delete(slot);
    this.simulation.removePlayer(slot);
    if (this.players.size === 0) this.resetEmpty();
    return removed;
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
    if (this.simulation.state.status !== "finished") {
      this.postRoundTicks = 0;
      return events;
    }

    if (events.some((event) => event.type === "round-finished")) {
      this.postRoundTicks = 0;
      return events;
    }

    this.postRoundTicks += 1;
    if (this.postRoundTicks >= this.roundResetTicks) {
      events.push(...this.resetRound());
    }
    return events;
  }

  snapshot(): DeathmatchSnapshotState {
    const state = this.simulation.state;
    return {
      tick: state.tick,
      status: state.status,
      timeRemainingTicks: state.timeRemainingTicks,
      players: state.players.map((player) => ({
        slot: player.slot,
        position: { ...player.position },
        alive: player.alive,
        respawnTicksRemaining: player.respawnTicksRemaining,
        spawnProtectionTicks: player.spawnProtectionTicks,
        bombCapacity: player.bombCapacity,
        blastRange: player.blastRange,
        speedTilesPerSecond: player.speedTilesPerSecond,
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

  private resetRound(): RoomEvent[] {
    const slots = [...this.players.keys()].sort((a, b) => a - b);
    this.simulation = this.createSimulation();
    for (const slot of slots) this.simulation.addPlayer(slot);
    this.postRoundTicks = 0;
    return [{ type: "room-reset", tick: this.simulation.state.tick }];
  }

  private resetEmpty(): void {
    this.simulation = this.createSimulation();
    this.postRoundTicks = 0;
  }
}
