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
  GameStatus,
  PowerUpType,
  SoftBlockKind,
  TilePos,
  Vec2,
} from "../grid/types.js";
import { CLASSIC_RULESET, type Ruleset } from "../rules/ruleset.js";
import { circleCollidesTiles, circleIntersectsTile, moveCircleWithCollision } from "./grid-motion.js";
import { nextRngState, rngUnit } from "./rng.js";

export { circleIntersectsTile } from "./grid-motion.js";

export interface EnemySpawn {
  type: EnemyType;
  tile: TilePos;
}

export interface PowerUpSpawn {
  type: PowerUpType;
  tile: TilePos;
}

export interface GameMapRuntime {
  layout: readonly string[];
  playerSpawn: TilePos;
  enemySpawns: readonly EnemySpawn[];
  hiddenPowerups: readonly PowerUpSpawn[];
  exitTile: TilePos;
  pressureSpawns: readonly EnemySpawn[];
  randomSeed: number;
}

export interface PlayerInput {
  moveX: number;
  moveY: number;
  placeBomb: boolean;
  sprint: boolean;
}

export interface PlayerState {
  position: Vec2;
  alive: boolean;
  lives: number;
  bombCapacity: number;
  blastRange: number;
  speedTilesPerSecond: number;
  bombKick: boolean;
}

export interface BombState {
  id: number;
  tile: TilePos;
  remainingTicks: number;
  range: number;
  passThroughPlayer: boolean;
  kind: BombKind;
  sliding: { dx: number; dy: number; progress: number } | null;
}

export interface ExplosionState {
  id: number;
  tiles: TilePos[];
  remainingTicks: number;
  kind: BombKind;
}

export interface EnemyState {
  id: number;
  type: EnemyType;
  position: Vec2;
  direction: Vec2;
  alive: boolean;
  hitsTaken: number;
  hitExplosionIds: number[];
  trailTiles: TilePos[];
  lastTile: TilePos;
  moveAccumulator: number;
}

export interface PowerUpState {
  id: number;
  type: PowerUpType;
  tile: TilePos;
  revealed: boolean;
}

export interface ExitState {
  tile: TilePos;
  revealed: boolean;
  unlocked: boolean;
}

export type GameEvent =
  | { type: "bomb-placed"; bombId: number; tile: TilePos }
  | { type: "explosion-started"; explosionId: number; bombId: number; tiles: TilePos[] }
  | { type: "soft-block-destroyed"; tile: TilePos; kind: SoftBlockKind }
  | { type: "powerup-revealed"; powerUpId: number; powerUpType: PowerUpType; tile: TilePos }
  | { type: "powerup-collected"; powerUpId: number; powerUpType: PowerUpType; tile: TilePos }
  | { type: "powerup-destroyed"; powerUpId: number; powerUpType: PowerUpType; tile: TilePos }
  | { type: "punishers-spawned"; enemyIds: number[]; tile: TilePos }
  | { type: "boss-spawned"; enemyIds: number[] }
  | { type: "exit-revealed"; tile: TilePos }
  | { type: "exit-unlocked"; tile: TilePos }
  | { type: "exit-locked"; tile: TilePos }
  | { type: "enemy-killed"; enemyId: number; enemyType: EnemyType }
  | { type: "enemy-hit"; enemyId: number; enemyType: EnemyType; hitsTaken: number }
  | { type: "slime-bomb-dropped"; bombId: number; enemyId: number; tile: TilePos }
  | { type: "pressure-spawned"; enemyIds: number[] }
  | { type: "player-killed" }
  | { type: "victory" }
  | { type: "defeat" };

export interface SimulationState {
  tick: number;
  status: GameStatus;
  timeRemainingTicks: number;
  player: PlayerState;
  softBlocks: Record<string, SoftBlockKind>;
  bombs: BombState[];
  explosions: ExplosionState[];
  enemies: EnemyState[];
  powerups: PowerUpState[];
  exit: ExitState;
  pressureSpawned: boolean;
  bossSpawned: boolean;
}

const CARDINAL_DIRECTIONS: readonly Vec2[] = Object.freeze([
  Object.freeze({ x: 1, y: 0 }),
  Object.freeze({ x: -1, y: 0 }),
  Object.freeze({ x: 0, y: 1 }),
  Object.freeze({ x: 0, y: -1 }),
]);
export function computeBlastTiles(
  grid: StaticGrid,
  softBlocks: Record<string, SoftBlockKind>,
  origin: TilePos,
  range: number,
): TilePos[] {
  const tiles: TilePos[] = [{ ...origin }];
  for (const direction of CARDINAL_DIRECTIONS) {
    for (let step = 1; step <= range; step += 1) {
      const pos = { x: origin.x + direction.x * step, y: origin.y + direction.y * step };
      if (!insideGrid(grid, pos) || tileAt(grid, pos) === "hard") break;
      tiles.push(pos);
      if (softBlocks[tileKey(pos)]) break;
    }
  }
  return tiles;
}

export class GameSimulation {
  readonly grid: StaticGrid;
  readonly state: SimulationState;
  private readonly rules: Ruleset;
  private readonly pressureSpawnDefs: readonly EnemySpawn[];
  private readonly bossSpawnDefs: readonly EnemySpawn[];
  private rngState: number;
  private nextBombId = 1;
  private nextExplosionId = 1;
  private nextEnemyId = 1;
  private nextPowerUpId = 1;

  constructor(map: GameMapRuntime, rules: Ruleset = CLASSIC_RULESET) {
    this.rules = rules;
    this.grid = parseStaticGrid(map.layout);
    this.rngState = map.randomSeed >>> 0;
    this.pressureSpawnDefs = map.pressureSpawns;
    // Broodmass entries in a solo map are boss spawn points, not initial
    // population: the boss arrives once the deck is otherwise cleared.
    this.bossSpawnDefs = map.enemySpawns.filter((spawn) => spawn.type === "broodmass");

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
      player: {
        position: tileCenter(map.playerSpawn),
        alive: true,
        lives: 1,
        bombKick: false,
        bombCapacity: rules.initialBombCapacity,
        blastRange: rules.initialBlastRange,
        speedTilesPerSecond: rules.initialSpeedTilesPerSecond,
      },
      softBlocks,
      bombs: [],
      explosions: [],
      enemies: map.enemySpawns.filter((spawn) => spawn.type !== "broodmass").map((spawn) => this.createEnemy(spawn)),
      powerups: map.hiddenPowerups.map((spawn) => ({
        id: this.nextPowerUpId++,
        type: spawn.type,
        tile: { ...spawn.tile },
        revealed: false,
      })),
      exit: {
        tile: { ...map.exitTile },
        revealed: false,
        unlocked: false,
      },
      pressureSpawned: false,
      bossSpawned: false,
    };
  }

  step(input: PlayerInput): GameEvent[] {
    const events: GameEvent[] = [];
    if (this.state.status !== "running") return events;

    this.state.tick += 1;
    this.advanceTimer(events);
    this.movePlayer(input);
    this.placeBomb(input, events);
    this.advanceBombs(events);
    this.applyExplosionDamage(events);
    this.moveEnemies(events);
    this.applyEnemyContact(events);
    this.collectPowerups(events);
    this.maybeSpawnBoss(events);
    this.updateExit(events);
    this.advanceExplosions();
    return events;
  }

  previewBlastTiles(bombId: number): TilePos[] {
    const bomb = this.state.bombs.find((candidate) => candidate.id === bombId);
    if (!bomb) return [];
    return computeBlastTiles(this.grid, this.state.softBlocks, bomb.tile, bomb.range);
  }

  private createEnemy(spawn: EnemySpawn): EnemyState {
    return {
      id: this.nextEnemyId++,
      type: spawn.type,
      position: tileCenter(spawn.tile),
      direction: { x: spawn.type === "crawler" ? -1 : 1, y: 0 },
      alive: true,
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

  private advanceTimer(events: GameEvent[]): void {
    if (this.state.timeRemainingTicks > 0) this.state.timeRemainingTicks -= 1;
    if (this.state.timeRemainingTicks !== 0 || this.state.pressureSpawned) return;

    this.state.pressureSpawned = true;
    const spawned: number[] = [];
    for (const spawn of this.pressureSpawnDefs) {
      const enemy = this.createEnemy(spawn);
      this.state.enemies.push(enemy);
      spawned.push(enemy.id);
    }
    if (spawned.length > 0) events.push({ type: "pressure-spawned", enemyIds: spawned });
  }

  private movePlayer(input: PlayerInput): void {
    const player = this.state.player;
    if (!player.alive) return;
    const length = Math.hypot(input.moveX, input.moveY);
    if (length === 0) return;
    const scale = length > 1 ? 1 / length : 1;
    const dt = 1 / this.rules.tickRate;
    const speed = player.speedTilesPerSecond * (input.sprint ? this.rules.sprintSpeedMultiplier : 1);
    this.moveCircle(
      player.position,
      input.moveX * scale * speed * dt,
      input.moveY * scale * speed * dt,
      this.rules.playerRadius,
      true,
    );
    if (player.bombKick) this.tryKickBomb(player, input.moveX, input.moveY);
  }

  private tryKickBomb(player: PlayerState, moveX: number, moveY: number): void {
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

  private placeBomb(input: PlayerInput, events: GameEvent[]): void {
    if (!input.placeBomb || !this.state.player.alive) return;
    if (this.state.bombs.length >= this.state.player.bombCapacity) return;

    const tile = tileOf(this.state.player.position);
    if (tileAt(this.grid, tile) === "hard" || this.state.softBlocks[tileKey(tile)]) return;
    if (this.state.bombs.some((bomb) => sameTile(bomb.tile, tile))) return;

    const bomb: BombState = {
      id: this.nextBombId++,
      tile,
      remainingTicks: this.rules.bombFuseTicks,
      range: this.state.player.blastRange,
      passThroughPlayer: true,
      kind: "plasma",
      sliding: null,
    };
    this.state.bombs.push(bomb);
    events.push({ type: "bomb-placed", bombId: bomb.id, tile: { ...tile } });
  }

  private advanceBombs(events: GameEvent[]): void {
    const player = this.state.player;
    const due: number[] = [];
    for (const bomb of this.state.bombs) {
      if (bomb.sliding) this.advanceSliding(bomb);
      if (
        bomb.passThroughPlayer &&
        player.alive &&
        !circleIntersectsTile(player.position, this.rules.playerRadius, bomb.tile)
      ) {
        bomb.passThroughPlayer = false;
      }
      bomb.remainingTicks -= 1;
      if (bomb.remainingTicks <= 0) due.push(bomb.id);
    }
    this.detonateQueue(due, events);
  }

  private detonateQueue(initialBombIds: number[], events: GameEvent[]): void {
    const queue = [...initialBombIds];
    const queued = new Set(queue);
    const revealedBefore = new Set(
      this.state.powerups.filter((powerup) => powerup.revealed).map((powerup) => powerup.id),
    );
    const exitRevealedBefore = this.state.exit.revealed;
    while (queue.length > 0) {
      const bombId = queue.shift();
      if (bombId === undefined) break;
      const index = this.state.bombs.findIndex((bomb) => bomb.id === bombId);
      if (index < 0) continue;

      const [bomb] = this.state.bombs.splice(index, 1);
      if (!bomb) continue;
      const tiles = computeBlastTiles(this.grid, this.state.softBlocks, bomb.tile, bomb.range);
      const explosion: ExplosionState = {
        id: this.nextExplosionId++,
        tiles,
        remainingTicks: this.rules.explosionDurationTicks,
        kind: bomb.kind,
      };
      this.state.explosions.push(explosion);
      events.push({
        type: "explosion-started",
        explosionId: explosion.id,
        bombId: bomb.id,
        tiles,
      });

      if (explosion.kind !== "slime") {
        for (const tile of tiles) this.destroySoftBlock(tile, events);
      }
      this.destroyPowerupsInBlast(tiles, revealedBefore, events);
      if (exitRevealedBefore && tiles.some((tile) => sameTile(tile, this.state.exit.tile))) {
        this.spawnPunishers(events, this.state.exit.tile, ["shambler", "shambler", "crawler"]);
      }
      const blastKeys = new Set(tiles.map((tile) => tileKey(tile)));
      for (const chained of this.state.bombs) {
        if (blastKeys.has(tileKey(chained.tile)) && !queued.has(chained.id)) {
          queued.add(chained.id);
          queue.push(chained.id);
        }
      }
    }
  }

  private destroyPowerupsInBlast(
    tiles: TilePos[],
    revealedBefore: Set<number>,
    events: GameEvent[],
  ): void {
    const destroyed: number[] = [];
    for (const powerup of this.state.powerups) {
      if (!revealedBefore.has(powerup.id)) continue;
      if (!tiles.some((tile) => sameTile(tile, powerup.tile))) continue;
      destroyed.push(powerup.id);
      events.push({
        type: "powerup-destroyed",
        powerUpId: powerup.id,
        powerUpType: powerup.type,
        tile: { ...powerup.tile },
      });
      this.spawnPunishers(events, powerup.tile, ["shambler", "shambler", "shambler"]);
    }
    if (destroyed.length > 0) {
      this.state.powerups = this.state.powerups.filter((powerup) => !destroyed.includes(powerup.id));
    }
  }

  private spawnPunishers(events: GameEvent[], tile: TilePos, types: EnemyType[]): void {
    const spawned: number[] = [];
    const burningIds = this.state.explosions.map((explosion) => explosion.id);
    for (const type of types) {
      const enemy = this.createEnemy({ type, tile: this.nearestOpenTile(tile) });
      enemy.hitExplosionIds.push(...burningIds);
      this.state.enemies.push(enemy);
      spawned.push(enemy.id);
    }
    events.push({ type: "punishers-spawned", enemyIds: spawned, tile: { ...tile } });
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

  private destroySoftBlock(tile: TilePos, events: GameEvent[]): void {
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
    if (!this.state.exit.revealed && sameTile(this.state.exit.tile, tile)) {
      this.state.exit.revealed = true;
      events.push({ type: "exit-revealed", tile: { ...tile } });
    }
  }

  private applyExplosionDamage(events: GameEvent[]): void {
    if (this.state.explosions.length === 0) return;
    for (const enemy of this.state.enemies) {
      if (!enemy.alive) continue;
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
      }
      if (!hit) continue;

      const hitPoints = enemy.type === "broodmass" ? this.rules.broodmassHitPoints : 1;
      if (enemy.hitsTaken >= hitPoints) {
        enemy.alive = false;
        events.push({ type: "enemy-killed", enemyId: enemy.id, enemyType: enemy.type });
      } else {
        events.push({
          type: "enemy-hit",
          enemyId: enemy.id,
          enemyType: enemy.type,
          hitsTaken: enemy.hitsTaken,
        });
      }
    }

    const player = this.state.player;
    if (player.alive && this.explosionTouches(player.position, this.rules.playerRadius)) {
      this.killPlayer(events);
    }
  }

  private explosionTouches(point: Vec2, radius: number): boolean {
    return this.state.explosions.some((explosion) =>
      explosion.tiles.some((tile) => circleIntersectsTile(point, radius, tile)),
    );
  }

  private moveEnemies(events: GameEvent[]): void {
    const dt = 1 / this.rules.tickRate;
    for (const enemy of this.state.enemies) {
      if (!enemy.alive) continue;
      if (this.isAtTileCenter(enemy.position)) this.chooseEnemyDirection(enemy);
      let speed = this.enemySpeed(enemy.type);
      if (enemy.type === "crawler" && this.hasLineOfSightToPlayer(enemy)) {
        speed *= this.rules.crawlerChaseSpeedMultiplier;
      }
      const before = { ...enemy.position };
      this.moveCircle(
        enemy.position,
        enemy.direction.x * speed * dt,
        enemy.direction.y * speed * dt,
        this.rules.enemyRadius,
        false,
      );
      const wanted = Math.max(Math.abs(enemy.direction.x), Math.abs(enemy.direction.y)) * speed * dt;
      const moved = Math.hypot(enemy.position.x - before.x, enemy.position.y - before.y);
      if (wanted > 0 && moved < wanted * 0.35) this.chooseEnemyDirection(enemy, true);
      this.trackEnemyMovement(enemy, moved, events);
    }
  }

  private trackEnemyMovement(enemy: EnemyState, moved: number, events: GameEvent[]): void {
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

  private dropSlimeBomb(enemy: EnemyState, events: GameEvent[]): void {
    const tile = tileOf(enemy.position);
    if (tileAt(this.grid, tile) === "hard" || this.state.softBlocks[tileKey(tile)]) return;
    if (this.state.bombs.some((bomb) => sameTile(bomb.tile, tile))) return;

    const bomb: BombState = {
      id: this.nextBombId++,
      tile,
      remainingTicks: this.rules.bombFuseTicks,
      range: this.rules.slimeBombBlastRange,
      passThroughPlayer: false,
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

  private hasLineOfSightToPlayer(enemy: EnemyState): boolean {
    const player = this.state.player;
    if (!player.alive) return false;
    const enemyTile = tileOf(enemy.position);
    const playerTile = tileOf(player.position);
    if (enemyTile.x !== playerTile.x && enemyTile.y !== playerTile.y) return false;
    const dx = Math.sign(playerTile.x - enemyTile.x);
    const dy = Math.sign(playerTile.y - enemyTile.y);
    let x = enemyTile.x + dx;
    let y = enemyTile.y + dy;
    while (x !== playerTile.x || y !== playerTile.y) {
      const tile = { x, y };
      if (tileAt(this.grid, tile) === "hard") return false;
      if (this.state.softBlocks[tileKey(tile)]) return false;
      x += dx;
      y += dy;
    }
    return true;
  }

  private chooseEnemyDirection(enemy: EnemyState, forceRedirect = false): void {
    const currentTile = tileOf(enemy.position);
    const open = CARDINAL_DIRECTIONS.filter((direction) => {
      const target = { x: currentTile.x + direction.x, y: currentTile.y + direction.y };
      return !this.collidesCircle(tileCenter(target), this.rules.enemyRadius, false);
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

    if (enemy.type === "crawler" && this.hasLineOfSightToPlayer(enemy)) {
      const enemyTile = tileOf(enemy.position);
      const playerTile = tileOf(this.state.player.position);
      const toward = {
        x: Math.sign(playerTile.x - enemyTile.x),
        y: Math.sign(playerTile.y - enemyTile.y),
      };
      const reachable = open.some((candidate) => candidate.x === toward.x && candidate.y === toward.y);
      if ((toward.x !== 0 || toward.y !== 0) && reachable) {
        enemy.direction = toward;
        return;
      }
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

  private applyEnemyContact(events: GameEvent[]): void {
    const player = this.state.player;
    if (!player.alive) return;
    const radius = this.rules.playerRadius + this.rules.enemyRadius;
    for (const enemy of this.state.enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.position.x - player.position.x;
      const dy = enemy.position.y - player.position.y;
      if (dx * dx + dy * dy <= radius * radius) {
        this.killPlayer(events);
        return;
      }
      for (const trailTile of enemy.trailTiles) {
        if (circleIntersectsTile(player.position, this.rules.playerRadius, trailTile)) {
          this.killPlayer(events);
          return;
        }
      }
    }
  }

  private collectPowerups(events: GameEvent[]): void {
    const player = this.state.player;
    if (!player.alive) return;
    const playerTile = tileOf(player.position);
    const index = this.state.powerups.findIndex(
      (powerup) => powerup.revealed && sameTile(powerup.tile, playerTile),
    );
    if (index < 0) return;

    const [powerup] = this.state.powerups.splice(index, 1);
    if (!powerup) return;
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
    });
  }

  private maybeSpawnBoss(events: GameEvent[]): void {
    if (this.state.bossSpawned || this.bossSpawnDefs.length === 0) return;
    if (this.state.enemies.some((enemy) => enemy.alive && enemy.type !== "broodmass")) return;
    this.state.bossSpawned = true;
    const burningIds = this.state.explosions.map((explosion) => explosion.id);
    const spawned: number[] = [];
    for (const def of this.bossSpawnDefs) {
      const enemy = this.createEnemy({ type: "broodmass", tile: this.nearestOpenTile(def.tile) });
      enemy.hitExplosionIds.push(...burningIds);
      this.state.enemies.push(enemy);
      spawned.push(enemy.id);
    }
    events.push({ type: "boss-spawned", enemyIds: spawned });
  }

  private updateExit(events: GameEvent[]): void {
    const exit = this.state.exit;
    const anyEnemyAlive = this.state.enemies.some((enemy) => enemy.alive);
    if (exit.revealed && exit.unlocked && anyEnemyAlive) {
      exit.unlocked = false;
      events.push({ type: "exit-locked", tile: { ...exit.tile } });
    }
    if (!exit.unlocked && exit.revealed && !anyEnemyAlive) {
      exit.unlocked = true;
      events.push({ type: "exit-unlocked", tile: { ...exit.tile } });
    }

    const player = this.state.player;
    if (
      player.alive &&
      exit.revealed &&
      exit.unlocked &&
      sameTile(tileOf(player.position), exit.tile)
    ) {
      this.state.status = "victory";
      events.push({ type: "victory" });
    }
  }

  private killPlayer(events: GameEvent[]): void {
    const player = this.state.player;
    if (!player.alive) return;
    player.alive = false;
    player.lives = Math.max(0, player.lives - 1);
    events.push({ type: "player-killed" });
    if (player.lives === 0) {
      this.state.status = "defeat";
      events.push({ type: "defeat" });
    }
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

  private moveCircle(
    position: Vec2,
    dx: number,
    dy: number,
    radius: number,
    forPlayer: boolean,
  ): void {
    moveCircleWithCollision(position, dx, dy, radius, (tile) =>
      this.isSolidTile(tile, forPlayer),
    );
  }

  private collidesCircle(position: Vec2, radius: number, forPlayer: boolean): boolean {
    return circleCollidesTiles(position, radius, (tile) => this.isSolidTile(tile, forPlayer));
  }

  private advanceSliding(bomb: BombState): void {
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
      bomb.passThroughPlayer = false;
      slide.progress -= 1;
    }
  }

  private isSolidTileForSlidingBomb(tile: TilePos, bombId: number): boolean {
    if (!insideGrid(this.grid, tile) || tileAt(this.grid, tile) === "hard") return true;
    if (this.state.softBlocks[tileKey(tile)]) return true;
    return this.state.bombs.some((bomb) => bomb.id !== bombId && sameTile(bomb.tile, tile));
  }

  private isSolidTile(tile: TilePos, forPlayer: boolean): boolean {
    if (!insideGrid(this.grid, tile) || tileAt(this.grid, tile) === "hard") return true;
    if (this.state.softBlocks[tileKey(tile)]) return true;
    return this.state.bombs.some(
      (bomb) => sameTile(bomb.tile, tile) && forPlayer && !bomb.passThroughPlayer,
    );
  }
}
