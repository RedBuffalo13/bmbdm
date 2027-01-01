import {
  insideGrid,
  isSoftTile,
  parseStaticGrid,
  sameTile,
  softKindOf,
  tileAt,
  tileCenter,
  tileKey,
  tileOf,
  type StaticGrid,
} from "../grid/grid.js";
import type {
  BombKind,
  EnemyType,
  PowerUpType,
  SoftBlockKind,
  TilePos,
  Vec2,
} from "../grid/types.js";
import { CLASSIC_RULESET, type Ruleset } from "../rules/ruleset.js";
import {
  circleCollidesTiles,
  circleIntersectsTile,
  moveCircleWithCollision,
} from "./grid-motion.js";
import { nextRngState, rngUnit } from "./rng.js";
import {
  computeBlastTiles,
  type EnemySpawn,
  type PlayerInput,
  type PowerUpSpawn,
} from "./simulation.js";

export interface DeathmatchMapRuntime {
  layout: readonly string[];
  playerSpawns: readonly TilePos[];
  monsterSpawns: readonly EnemySpawn[];
  hiddenPowerups: readonly PowerUpSpawn[];
  randomSeed: number;
}

export interface DeathmatchRuleset extends Ruleset {
  playerRespawnTicks: number;
  playerSpawnProtectionTicks: number;
  monsterRespawnTicks: number;
}

export const DEATHMATCH_RULESET: DeathmatchRuleset = Object.freeze({
  ...CLASSIC_RULESET,
  timeLimitSeconds: 240,
  playerRespawnTicks: 90,
  playerSpawnProtectionTicks: 60,
  monsterRespawnTicks: 150,
});

export type DeathmatchStatus = "running" | "finished";
export type DeathmatchKillCause = "explosion" | "monster";

export interface DeathmatchPlayerState {
  slot: number;
  position: Vec2;
  alive: boolean;
  respawnTicksRemaining: number;
  spawnProtectionTicks: number;
  bombCapacity: number;
  blastRange: number;
  speedTilesPerSecond: number;
  bombKick: boolean;
  frags: number;
  deaths: number;
}

export interface DeathmatchBombState {
  id: number;
  ownerSlot: number | null;
  tile: TilePos;
  remainingTicks: number;
  range: number;
  passThroughSlots: number[];
  kind: BombKind;
  sliding: { dx: number; dy: number; progress: number } | null;
}

export interface DeathmatchExplosionState {
  id: number;
  ownerSlot: number | null;
  tiles: TilePos[];
  remainingTicks: number;
  kind: BombKind;
}

export interface DeathmatchEnemyState {
  id: number;
  type: EnemyType;
  position: Vec2;
  direction: Vec2;
  alive: boolean;
  spawnTile: TilePos;
  hitsTaken: number;
  hitExplosionIds: number[];
  trailTiles: TilePos[];
  lastTile: TilePos;
  moveAccumulator: number;
}

export interface MonsterRespawnState {
  type: EnemyType;
  tile: TilePos;
  remainingTicks: number;
}

export interface DeathmatchPowerUpState {
  id: number;
  type: PowerUpType;
  tile: TilePos;
  revealed: boolean;
}

export interface DeathmatchResult {
  winnerSlots: number[];
  highestFrags: number;
  draw: boolean;
}

export type DeathmatchEvent =
  | { type: "bomb-placed"; bombId: number; ownerSlot: number; tile: TilePos }
  | {
      type: "explosion-started";
      explosionId: number;
      bombId: number;
      ownerSlot: number | null;
      tiles: TilePos[];
    }
  | { type: "soft-block-destroyed"; tile: TilePos; kind: SoftBlockKind }
  | { type: "powerup-revealed"; powerUpId: number; powerUpType: PowerUpType; tile: TilePos }
  | {
      type: "powerup-collected";
      powerUpId: number;
      powerUpType: PowerUpType;
      tile: TilePos;
      playerSlot: number;
    }
  | {
      type: "monster-killed";
      enemyId: number;
      enemyType: EnemyType;
      killerSlot: number | null;
    }
  | { type: "monster-hit"; enemyId: number; enemyType: EnemyType; hitsTaken: number; killerSlot: number | null }
  | { type: "slime-bomb-dropped"; bombId: number; enemyId: number; tile: TilePos }
  | { type: "monster-respawned"; enemyId: number; enemyType: EnemyType; tile: TilePos }
  | {
      type: "player-killed";
      playerSlot: number;
      cause: DeathmatchKillCause;
      killerSlot: number | null;
    }
  | { type: "frag-awarded"; playerSlot: number; victimSlot: number; frags: number }
  | { type: "player-respawned"; playerSlot: number; tile: TilePos }
  | { type: "round-finished"; result: DeathmatchResult };

export interface DeathmatchSimulationState {
  tick: number;
  status: DeathmatchStatus;
  timeRemainingTicks: number;
  players: DeathmatchPlayerState[];
  softBlocks: Record<string, SoftBlockKind>;
  bombs: DeathmatchBombState[];
  explosions: DeathmatchExplosionState[];
  enemies: DeathmatchEnemyState[];
  monsterRespawns: MonsterRespawnState[];
  powerups: DeathmatchPowerUpState[];
  result: DeathmatchResult | null;
}

const CARDINAL_DIRECTIONS: readonly Vec2[] = Object.freeze([
  Object.freeze({ x: 1, y: 0 }),
  Object.freeze({ x: -1, y: 0 }),
  Object.freeze({ x: 0, y: 1 }),
  Object.freeze({ x: 0, y: -1 }),
]);
const IDLE_INPUT: PlayerInput = Object.freeze({ moveX: 0, moveY: 0, placeBomb: false, sprint: false });

export class DeathmatchSimulation {
  readonly grid: StaticGrid;
  readonly state: DeathmatchSimulationState;
  private readonly rules: DeathmatchRuleset;
  private readonly map: DeathmatchMapRuntime;
  private rngState: number;
  private nextBombId = 1;
  private nextExplosionId = 1;
  private nextEnemyId = 1;
  private nextPowerUpId = 1;

  constructor(map: DeathmatchMapRuntime, rules: DeathmatchRuleset = DEATHMATCH_RULESET) {
    this.rules = rules;
    this.map = map;
    this.grid = parseStaticGrid(map.layout);
    this.rngState = map.randomSeed >>> 0;

    const softBlocks: Record<string, SoftBlockKind> = {};
    for (let y = 0; y < this.grid.height; y += 1) {
      for (let x = 0; x < this.grid.width; x += 1) {
        const kind = tileAt(this.grid, { x, y });
        if (isSoftTile(kind)) softBlocks[tileKey({ x, y })] = softKindOf(kind);
      }
    }

    this.state = {
      tick: 0,
      status: "running",
      timeRemainingTicks: rules.timeLimitSeconds * rules.tickRate,
      players: [],
      softBlocks,
      bombs: [],
      explosions: [],
      enemies: map.monsterSpawns.map((spawn) => this.createEnemy(spawn)),
      monsterRespawns: [],
      powerups: map.hiddenPowerups.map((spawn) => ({
        id: this.nextPowerUpId++,
        type: spawn.type,
        tile: { ...spawn.tile },
        revealed: false,
      })),
      result: null,
    };
  }

  addPlayer(slot: number): boolean {
    if (!Number.isInteger(slot) || slot < 0 || slot >= this.map.playerSpawns.length) {
      throw new Error(`invalid player slot ${slot}`);
    }
    if (this.state.players.some((player) => player.slot === slot)) return false;
    const spawn = this.map.playerSpawns[slot];
    if (!spawn) throw new Error(`missing player spawn for slot ${slot}`);
    const player: DeathmatchPlayerState = {
      slot,
      position: tileCenter(spawn),
      alive: true,
      respawnTicksRemaining: 0,
      spawnProtectionTicks: this.rules.playerSpawnProtectionTicks,
      bombCapacity: this.rules.initialBombCapacity,
      blastRange: this.rules.initialBlastRange,
      speedTilesPerSecond: this.rules.initialSpeedTilesPerSecond,
      bombKick: false,
      frags: 0,
      deaths: 0,
    };
    const insertIndex = this.state.players.findIndex((candidate) => candidate.slot > slot);
    if (insertIndex < 0) this.state.players.push(player);
    else this.state.players.splice(insertIndex, 0, player);
    return true;
  }

  removePlayer(slot: number): boolean {
    const index = this.state.players.findIndex((player) => player.slot === slot);
    if (index < 0) return false;
    this.state.players.splice(index, 1);
    this.state.bombs = this.state.bombs.filter((bomb) => bomb.ownerSlot !== slot);
    for (const bomb of this.state.bombs) {
      bomb.passThroughSlots = bomb.passThroughSlots.filter((candidate) => candidate !== slot);
    }
    return true;
  }

  step(inputs: ReadonlyMap<number, PlayerInput>): DeathmatchEvent[] {
    const events: DeathmatchEvent[] = [];
    if (this.state.status !== "running") return events;

    this.state.tick += 1;
    this.advanceTimer(events);
    if (this.state.status !== "running") return events;

    this.advanceRespawns(events);
    this.movePlayers(inputs);
    this.placeBombs(inputs, events);
    this.advanceBombs(events);
    this.applyExplosionDamage(events);
    this.moveEnemies(events);
    this.applyEnemyContact(events);
    this.collectPowerups(events);
    this.advanceExplosions();
    return events;
  }

  previewBlastTiles(bombId: number): TilePos[] {
    const bomb = this.state.bombs.find((candidate) => candidate.id === bombId);
    if (!bomb) return [];
    return computeBlastTiles(this.grid, this.state.softBlocks, bomb.tile, bomb.range);
  }

  private createEnemy(spawn: EnemySpawn): DeathmatchEnemyState {
    return {
      id: this.nextEnemyId++,
      type: spawn.type,
      position: tileCenter(spawn.tile),
      direction: { x: spawn.type === "crawler" ? -1 : 1, y: 0 },
      alive: true,
      spawnTile: { ...spawn.tile },
      hitsTaken: 0,
      hitExplosionIds: [],
      trailTiles: [],
      lastTile: { ...spawn.tile },
      moveAccumulator: 0,
    };
  }

  private enemySpeed(type: EnemyType): number {
    if (type === "crawler") return this.rules.crawlerSpeedTilesPerSecond;
    if (type === "broodmass") return this.rules.broodmassSpeedTilesPerSecond;
    return this.rules.shamblerSpeedTilesPerSecond;
  }

  private advanceTimer(events: DeathmatchEvent[]): void {
    if (this.state.timeRemainingTicks > 0) this.state.timeRemainingTicks -= 1;
    if (this.state.timeRemainingTicks !== 0) return;
    this.finishRound(events);
  }

  private finishRound(events: DeathmatchEvent[]): void {
    if (this.state.status === "finished") return;
    this.state.status = "finished";
    const highestFrags = this.state.players.reduce(
      (highest, player) => Math.max(highest, player.frags),
      0,
    );
    const winnerSlots = this.state.players
      .filter((player) => player.frags === highestFrags)
      .map((player) => player.slot);
    const result: DeathmatchResult = {
      winnerSlots,
      highestFrags,
      draw: winnerSlots.length !== 1,
    };
    this.state.result = result;
    events.push({ type: "round-finished", result });
  }

  private advanceRespawns(events: DeathmatchEvent[]): void {
    for (const player of this.state.players) {
      if (player.spawnProtectionTicks > 0) player.spawnProtectionTicks -= 1;
      if (player.alive || player.respawnTicksRemaining === 0) continue;
      player.respawnTicksRemaining -= 1;
      if (player.respawnTicksRemaining === 0) this.respawnPlayer(player, events);
    }

    const remaining: MonsterRespawnState[] = [];
    for (const respawn of this.state.monsterRespawns) {
      respawn.remainingTicks -= 1;
      if (respawn.remainingTicks > 0) {
        remaining.push(respawn);
        continue;
      }
      const enemy = this.createEnemy({ type: respawn.type, tile: respawn.tile });
      this.state.enemies.push(enemy);
      events.push({
        type: "monster-respawned",
        enemyId: enemy.id,
        enemyType: enemy.type,
        tile: { ...respawn.tile },
      });
    }
    this.state.monsterRespawns = remaining;
  }

  private respawnPlayer(player: DeathmatchPlayerState, events: DeathmatchEvent[]): void {
    const spawn = this.map.playerSpawns[player.slot];
    if (!spawn) return;
    player.position = tileCenter(spawn);
    player.alive = true;
    player.spawnProtectionTicks = this.rules.playerSpawnProtectionTicks;
    player.bombCapacity = this.rules.initialBombCapacity;
    player.blastRange = this.rules.initialBlastRange;
    player.speedTilesPerSecond = this.rules.initialSpeedTilesPerSecond;
    player.bombKick = false;
    events.push({ type: "player-respawned", playerSlot: player.slot, tile: { ...spawn } });
  }

  private movePlayers(inputs: ReadonlyMap<number, PlayerInput>): void {
    const dt = 1 / this.rules.tickRate;
    for (const player of this.state.players) {
      if (!player.alive) continue;
      const input = inputs.get(player.slot) ?? IDLE_INPUT;
      const moveX = Number.isFinite(input.moveX) ? input.moveX : 0;
      const moveY = Number.isFinite(input.moveY) ? input.moveY : 0;
      const length = Math.hypot(moveX, moveY);
      if (length === 0) continue;
      const scale = length > 1 ? 1 / length : 1;
      const speed = player.speedTilesPerSecond * (input.sprint === true ? this.rules.sprintSpeedMultiplier : 1);
      moveCircleWithCollision(
        player.position,
        moveX * scale * speed * dt,
        moveY * scale * speed * dt,
        this.rules.playerRadius,
        (tile) => this.isSolidTileForPlayer(tile, player.slot),
      );
    }
    if (this.rules.playerBodyBlocking) this.separatePlayers();
    for (const player of this.state.players) {
      if (!player.alive || !player.bombKick) continue;
      const input = inputs.get(player.slot) ?? IDLE_INPUT;
      this.tryKickBomb(player, input.moveX, input.moveY);
    }
  }

  private separatePlayers(): void {
    const minDistance = this.rules.playerRadius * 2;
    const alive = this.state.players.filter((player) => player.alive);
    for (let first = 0; first < alive.length; first += 1) {
      for (let second = first + 1; second < alive.length; second += 1) {
        const a = alive[first]!;
        const b = alive[second]!;
        let dx = b.position.x - a.position.x;
        let dy = b.position.y - a.position.y;
        let distance = Math.hypot(dx, dy);
        if (distance >= minDistance) continue;
        if (distance === 0) {
          dx = 1;
          dy = 0;
          distance = 1;
        }
        const push = (minDistance - distance) / 2;
        const nx = dx / distance;
        const ny = dy / distance;
        moveCircleWithCollision(
          a.position,
          -nx * push,
          -ny * push,
          this.rules.playerRadius,
          (tile) => this.isSolidTileForPlayer(tile, a.slot),
        );
        moveCircleWithCollision(
          b.position,
          nx * push,
          ny * push,
          this.rules.playerRadius,
          (tile) => this.isSolidTileForPlayer(tile, b.slot),
        );
      }
    }
  }

  private tryKickBomb(player: DeathmatchPlayerState, moveX: number, moveY: number): void {
    if (!Number.isFinite(moveX) || !Number.isFinite(moveY)) return;
    const dx = Math.abs(moveX) >= Math.abs(moveY) ? Math.sign(moveX) : 0;
    const dy = dx === 0 ? Math.sign(moveY) : 0;
    if (dx === 0 && dy === 0) return;
    // Collision resolution stops the player exactly at the bomb boundary, so a
    // strict overlap test never fires — detect contact with a small epsilon and
    // require the bomb to sit in the row or column the player pushes toward.
    const contactRadius = this.rules.playerRadius + 0.05;
    const playerTile = tileOf(player.position);
    for (const bomb of this.state.bombs) {
      if (bomb.sliding || bomb.kind !== "plasma") continue;
      if (dx !== 0 && bomb.tile.y !== playerTile.y) continue;
      if (dy !== 0 && bomb.tile.x !== playerTile.x) continue;
      if (!circleIntersectsTile(player.position, contactRadius, bomb.tile)) continue;
      const towardX = bomb.tile.x + 0.5 - player.position.x;
      const towardY = bomb.tile.y + 0.5 - player.position.y;
      if (towardX * dx + towardY * dy <= 0) continue;
      bomb.sliding = { dx, dy, progress: 0 };
    }
  }

  private placeBombs(
    inputs: ReadonlyMap<number, PlayerInput>,
    events: DeathmatchEvent[],
  ): void {
    for (const player of this.state.players) {
      const input = inputs.get(player.slot) ?? IDLE_INPUT;
      if (!input.placeBomb || !player.alive) continue;
      const ownedBombs = this.state.bombs.filter((bomb) => bomb.ownerSlot === player.slot).length;
      if (ownedBombs >= player.bombCapacity) continue;

      const tile = tileOf(player.position);
      if (tileAt(this.grid, tile) === "hard" || this.state.softBlocks[tileKey(tile)]) continue;
      if (this.state.bombs.some((bomb) => sameTile(bomb.tile, tile))) continue;

      const passThroughSlots = this.state.players
        .filter(
          (candidate) =>
            candidate.alive &&
            circleIntersectsTile(candidate.position, this.rules.playerRadius, tile),
        )
        .map((candidate) => candidate.slot)
        .sort((a, b) => a - b);
      const bomb: DeathmatchBombState = {
        id: this.nextBombId++,
        ownerSlot: player.slot,
        tile,
        remainingTicks: this.rules.bombFuseTicks,
        range: player.blastRange,
        passThroughSlots,
        kind: "plasma",
        sliding: null,
      };
      this.state.bombs.push(bomb);
      events.push({
        type: "bomb-placed",
        bombId: bomb.id,
        ownerSlot: player.slot,
        tile: { ...tile },
      });
    }
  }

  private advanceBombs(events: DeathmatchEvent[]): void {
    const due: number[] = [];
    for (const bomb of this.state.bombs) {
      if (bomb.sliding) this.advanceSliding(bomb);
      bomb.passThroughSlots = bomb.passThroughSlots.filter((slot) => {
        const player = this.state.players.find((candidate) => candidate.slot === slot);
        return (
          player?.alive === true &&
          circleIntersectsTile(player.position, this.rules.playerRadius, bomb.tile)
        );
      });
      bomb.remainingTicks -= 1;
      if (bomb.remainingTicks <= 0) due.push(bomb.id);
    }
    this.detonateQueue(due, events);
  }

  private detonateQueue(initialBombIds: number[], events: DeathmatchEvent[]): void {
    const queue = [...initialBombIds];
    const queued = new Set(queue);
    const revealedBefore = new Set(
      this.state.powerups.filter((powerup) => powerup.revealed).map((powerup) => powerup.id),
    );
    while (queue.length > 0) {
      const bombId = queue.shift();
      if (bombId === undefined) break;
      const index = this.state.bombs.findIndex((bomb) => bomb.id === bombId);
      if (index < 0) continue;

      const [bomb] = this.state.bombs.splice(index, 1);
      if (!bomb) continue;
      const tiles = computeBlastTiles(this.grid, this.state.softBlocks, bomb.tile, bomb.range);
      const explosion: DeathmatchExplosionState = {
        id: this.nextExplosionId++,
        ownerSlot: bomb.ownerSlot,
        tiles,
        remainingTicks: this.rules.explosionDurationTicks,
        kind: bomb.kind,
      };
      this.state.explosions.push(explosion);
      events.push({
        type: "explosion-started",
        explosionId: explosion.id,
        bombId: bomb.id,
        ownerSlot: bomb.ownerSlot,
        tiles,
      });

      if (explosion.kind !== "slime") {
        for (const tile of tiles) this.destroySoftBlock(tile, events);
      }
      this.destroyPowerupsInBlast(tiles, revealedBefore);
      const blastKeys = new Set(tiles.map((tile) => tileKey(tile)));
      for (const chained of this.state.bombs) {
        if (blastKeys.has(tileKey(chained.tile)) && !queued.has(chained.id)) {
          queued.add(chained.id);
          queue.push(chained.id);
        }
      }
    }
  }

  private destroyPowerupsInBlast(tiles: TilePos[], revealedBefore: Set<number>): void {
    const destroyed: number[] = [];
    for (const powerup of this.state.powerups) {
      if (!revealedBefore.has(powerup.id)) continue;
      if (!tiles.some((tile) => sameTile(tile, powerup.tile))) continue;
      destroyed.push(powerup.id);
      const burningIds = this.state.explosions.map((explosion) => explosion.id);
      for (let index = 0; index < 3; index += 1) {
        const enemy = this.createEnemy({ type: "shambler", tile: this.nearestOpenTile(powerup.tile) });
        enemy.hitExplosionIds.push(...burningIds);
        this.state.enemies.push(enemy);
      }
    }
    if (destroyed.length > 0) {
      this.state.powerups = this.state.powerups.filter((powerup) => !destroyed.includes(powerup.id));
    }
  }

  private nearestOpenTile(tile: TilePos): TilePos {
    for (let radius = 0; radius <= 3; radius += 1) {
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
          const candidate = { x: tile.x + dx, y: tile.y + dy };
          if (!insideGrid(this.grid, candidate)) continue;
          if (tileAt(this.grid, candidate) === "hard") continue;
          if (this.state.softBlocks[tileKey(candidate)]) continue;
          return candidate;
        }
      }
    }
    return { ...tile };
  }

  private destroySoftBlock(tile: TilePos, events: DeathmatchEvent[]): void {
    const key = tileKey(tile);
    const kind = this.state.softBlocks[key];
    if (!kind) return;
    delete this.state.softBlocks[key];
    events.push({ type: "soft-block-destroyed", tile: { ...tile }, kind });

    for (const powerup of this.state.powerups) {
      if (!powerup.revealed && sameTile(powerup.tile, tile)) {
        powerup.revealed = true;
        events.push({
          type: "powerup-revealed",
          powerUpId: powerup.id,
          powerUpType: powerup.type,
          tile: { ...tile },
        });
      }
    }
  }

  private applyExplosionDamage(events: DeathmatchEvent[]): void {
    if (this.state.explosions.length === 0) return;
    for (const enemy of this.state.enemies) {
      if (!enemy.alive) continue;
      let killerSlot: number | null = null;
      let hit = false;
      for (const explosion of this.state.explosions) {
        if (enemy.hitExplosionIds.includes(explosion.id)) continue;
        if (explosion.kind === "slime") continue;
        const touching = explosion.tiles.some((tile) =>
          circleIntersectsTile(enemy.position, this.rules.enemyRadius, tile),
        );
        if (!touching) continue;
        enemy.hitExplosionIds.push(explosion.id);
        enemy.hitsTaken += 1;
        hit = true;
        if (explosion.ownerSlot !== null) killerSlot = explosion.ownerSlot;
      }
      if (!hit) continue;

      const hitPoints = enemy.type === "broodmass" ? this.rules.broodmassHitPoints : 1;
      if (enemy.hitsTaken >= hitPoints) {
        enemy.alive = false;
        this.state.monsterRespawns.push({
          type: enemy.type,
          tile: { ...enemy.spawnTile },
          remainingTicks: this.rules.monsterRespawnTicks,
        });
        events.push({
          type: "monster-killed",
          enemyId: enemy.id,
          enemyType: enemy.type,
          killerSlot,
        });
      } else {
        events.push({
          type: "monster-hit",
          enemyId: enemy.id,
          enemyType: enemy.type,
          hitsTaken: enemy.hitsTaken,
          killerSlot,
        });
      }
    }

    this.state.enemies = this.state.enemies.filter((enemy) => enemy.alive);

    for (const player of this.state.players) {
      if (!player.alive || player.spawnProtectionTicks > 0) continue;
      const explosion = this.explosionTouching(player.position, this.rules.playerRadius);
      if (!explosion) continue;
      this.killPlayer(player, "explosion", explosion.ownerSlot, events);
    }
  }

  private explosionTouching(
    point: Vec2,
    radius: number,
  ): DeathmatchExplosionState | null {
    for (const explosion of this.state.explosions) {
      if (explosion.tiles.some((tile) => circleIntersectsTile(point, radius, tile))) {
        return explosion;
      }
    }
    return null;
  }

  private moveEnemies(events: DeathmatchEvent[]): void {
    const dt = 1 / this.rules.tickRate;
    for (const enemy of this.state.enemies) {
      if (!enemy.alive) continue;
      if (this.isAtTileCenter(enemy.position)) this.chooseEnemyDirection(enemy);
      const speed = this.enemySpeed(enemy.type);
      const before = { ...enemy.position };
      moveCircleWithCollision(
        enemy.position,
        enemy.direction.x * speed * dt,
        enemy.direction.y * speed * dt,
        this.rules.enemyRadius,
        (tile) => this.isSolidTileForEnemy(tile),
      );
      const wanted = Math.max(Math.abs(enemy.direction.x), Math.abs(enemy.direction.y)) * speed * dt;
      const moved = Math.hypot(enemy.position.x - before.x, enemy.position.y - before.y);
      if (wanted > 0 && moved < wanted * 0.35) this.chooseEnemyDirection(enemy, true);
      this.trackEnemyMovement(enemy, moved, events);
    }
  }

  private trackEnemyMovement(enemy: DeathmatchEnemyState, moved: number, events: DeathmatchEvent[]): void {
    const tile = tileOf(enemy.position);
    if (!sameTile(tile, enemy.lastTile)) {
      if (enemy.type === "crawler") {
        enemy.trailTiles = enemy.trailTiles.filter((existing) => !sameTile(existing, enemy.lastTile));
        enemy.trailTiles.unshift({ ...enemy.lastTile });
        if (enemy.trailTiles.length > this.rules.slimeTrailLength) {
          enemy.trailTiles.length = this.rules.slimeTrailLength;
        }
      }
      enemy.lastTile = tile;
    }

    if (enemy.type !== "broodmass" || moved <= 0) return;
    enemy.moveAccumulator += moved;
    if (enemy.moveAccumulator < this.rules.slimeBombMoveTiles) return;
    enemy.moveAccumulator -= this.rules.slimeBombMoveTiles;
    this.dropSlimeBomb(enemy, events);
  }

  private dropSlimeBomb(enemy: DeathmatchEnemyState, events: DeathmatchEvent[]): void {
    const tile = tileOf(enemy.position);
    if (tileAt(this.grid, tile) === "hard" || this.state.softBlocks[tileKey(tile)]) return;
    if (this.state.bombs.some((bomb) => sameTile(bomb.tile, tile))) return;

    const bomb: DeathmatchBombState = {
      id: this.nextBombId++,
      ownerSlot: null,
      tile,
      remainingTicks: this.rules.bombFuseTicks,
      range: this.rules.slimeBombBlastRange,
      passThroughSlots: [],
      kind: "slime",
      sliding: null,
    };
    this.state.bombs.push(bomb);
    events.push({
      type: "slime-bomb-dropped",
      bombId: bomb.id,
      enemyId: enemy.id,
      tile: { ...tile },
    });
  }

  private chooseEnemyDirection(enemy: DeathmatchEnemyState, forceRedirect = false): void {
    const currentTile = tileOf(enemy.position);
    const open = CARDINAL_DIRECTIONS.filter((direction) => {
      const target = { x: currentTile.x + direction.x, y: currentTile.y + direction.y };
      return !circleCollidesTiles(tileCenter(target), this.rules.enemyRadius, (tile) =>
        this.isSolidTileForEnemy(tile),
      );
    });
    if (open.length === 0) {
      enemy.direction = { x: 0, y: 0 };
      return;
    }

    if (enemy.type === "shambler") {
      const preferred = this.shamblerPreference(enemy.direction);
      enemy.direction = preferred.find((direction) =>
        open.some((candidate) => candidate.x === direction.x && candidate.y === direction.y),
      ) ?? open[0] ?? { x: 0, y: 0 };
      return;
    }

    const reverse = { x: -enemy.direction.x, y: -enemy.direction.y };
    const choices = forceRedirect
      ? open
      : open.filter(
          (direction) =>
            open.length === 1 || direction.x !== reverse.x || direction.y !== reverse.y,
        );
    this.rngState = nextRngState(this.rngState);
    const index = Math.floor(rngUnit(this.rngState) * choices.length) % choices.length;
    enemy.direction = choices[index] ?? open[0] ?? { x: 0, y: 0 };
  }

  private shamblerPreference(direction: Vec2): Vec2[] {
    if (direction.x !== 0) {
      return [
        direction,
        { x: 0, y: direction.x },
        { x: 0, y: -direction.x },
        { x: -direction.x, y: 0 },
      ];
    }
    if (direction.y !== 0) {
      return [
        direction,
        { x: -direction.y, y: 0 },
        { x: direction.y, y: 0 },
        { x: 0, y: -direction.y },
      ];
    }
    return [...CARDINAL_DIRECTIONS];
  }

  private applyEnemyContact(events: DeathmatchEvent[]): void {
    const radius = this.rules.playerRadius + this.rules.enemyRadius;
    for (const player of this.state.players) {
      if (!player.alive || player.spawnProtectionTicks > 0) continue;
      let killed = false;
      for (const enemy of this.state.enemies) {
        if (!enemy.alive) continue;
        const dx = enemy.position.x - player.position.x;
        const dy = enemy.position.y - player.position.y;
        if (dx * dx + dy * dy <= radius * radius) {
          this.killPlayer(player, "monster", null, events);
          killed = true;
          break;
        }
        for (const trailTile of enemy.trailTiles) {
          if (circleIntersectsTile(player.position, this.rules.playerRadius, trailTile)) {
            this.killPlayer(player, "monster", null, events);
            killed = true;
            break;
          }
        }
        if (killed) break;
      }
    }
  }

  private collectPowerups(events: DeathmatchEvent[]): void {
    for (const player of this.state.players) {
      if (!player.alive) continue;
      const playerTile = tileOf(player.position);
      const index = this.state.powerups.findIndex(
        (powerup) => powerup.revealed && sameTile(powerup.tile, playerTile),
      );
      if (index < 0) continue;

      const [powerup] = this.state.powerups.splice(index, 1);
      if (!powerup) continue;
      if (powerup.type === "bomb-capacity") {
        player.bombCapacity = Math.min(player.bombCapacity + 1, this.rules.maxBombCapacity);
      } else if (powerup.type === "blast-range") {
        player.blastRange = Math.min(player.blastRange + 1, this.rules.maxBlastRange);
      } else if (powerup.type === "bomb-kick") {
        player.bombKick = true;
      } else {
        player.speedTilesPerSecond = Math.min(
          player.speedTilesPerSecond + this.rules.speedPowerUpStep,
          this.rules.maxSpeedTilesPerSecond,
        );
      }
      events.push({
        type: "powerup-collected",
        powerUpId: powerup.id,
        powerUpType: powerup.type,
        tile: { ...powerup.tile },
        playerSlot: player.slot,
      });
    }
  }

  private killPlayer(
    player: DeathmatchPlayerState,
    cause: DeathmatchKillCause,
    killerSlot: number | null,
    events: DeathmatchEvent[],
  ): void {
    if (!player.alive) return;
    player.alive = false;
    player.deaths += 1;
    player.respawnTicksRemaining = this.rules.playerRespawnTicks;
    player.spawnProtectionTicks = 0;
    events.push({
      type: "player-killed",
      playerSlot: player.slot,
      cause,
      killerSlot,
    });

    if (cause !== "explosion" || killerSlot === null || killerSlot === player.slot) return;
    const killer = this.state.players.find((candidate) => candidate.slot === killerSlot);
    if (!killer) return;
    killer.frags += 1;
    events.push({
      type: "frag-awarded",
      playerSlot: killer.slot,
      victimSlot: player.slot,
      frags: killer.frags,
    });
  }

  private advanceExplosions(): void {
    for (const explosion of this.state.explosions) explosion.remainingTicks -= 1;
    this.state.explosions = this.state.explosions.filter(
      (explosion) => explosion.remainingTicks > 0,
    );
  }

  private isAtTileCenter(point: Vec2): boolean {
    const center = tileCenter(tileOf(point));
    return Math.abs(point.x - center.x) < 0.035 && Math.abs(point.y - center.y) < 0.035;
  }

  private advanceSliding(bomb: DeathmatchBombState): void {
    const slide = bomb.sliding;
    if (!slide) return;
    const dt = 1 / this.rules.tickRate;
    slide.progress += this.rules.bombKickSpeedTilesPerSecond * dt;
    while (slide.progress >= 1) {
      const next = { x: bomb.tile.x + slide.dx, y: bomb.tile.y + slide.dy };
      if (this.isSolidTileForSlidingBomb(next, bomb.id)) {
        bomb.sliding = null;
        break;
      }
      bomb.tile = next;
      bomb.passThroughSlots = [];
      slide.progress -= 1;
    }
  }

  private isSolidTileForSlidingBomb(tile: TilePos, bombId: number): boolean {
    if (!insideGrid(this.grid, tile) || tileAt(this.grid, tile) === "hard") return true;
    if (this.state.softBlocks[tileKey(tile)]) return true;
    return this.state.bombs.some((bomb) => bomb.id !== bombId && sameTile(bomb.tile, tile));
  }

  private isSolidTileForPlayer(tile: TilePos, playerSlot: number): boolean {
    if (!insideGrid(this.grid, tile) || tileAt(this.grid, tile) === "hard") return true;
    if (this.state.softBlocks[tileKey(tile)]) return true;
    return this.state.bombs.some(
      (bomb) => sameTile(bomb.tile, tile) && !bomb.passThroughSlots.includes(playerSlot),
    );
  }

  private isSolidTileForEnemy(tile: TilePos): boolean {
    if (!insideGrid(this.grid, tile) || tileAt(this.grid, tile) === "hard") return true;
    return Boolean(this.state.softBlocks[tileKey(tile)]);
  }
}
