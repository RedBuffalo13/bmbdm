import {
  insideGrid,
  isSoftTile,
  nextRngState,
  parseStaticGrid,
  rngUnit,
  tileAt,
  tileKey,
  type DeathmatchMapRuntime,
  type GameMapRuntime,
  type SoftTileKind,
  type TileKind,
  type TilePos,
} from "@bmbdm/game-core";
import { validateMapDefinition, type ReactorMapDefinition } from "./schema.js";
import {
  validateDeathmatchArenaDefinition,
  type DeathmatchArenaDefinition,
} from "./deathmatch-schema.js";

const MIN_SOLO_ENEMY_SPAWN_DISTANCE = 3;
const MIN_DEATHMATCH_MONSTER_SPAWN_DISTANCE = 5;
const SPAWN_SAFE_MANHATTAN_DISTANCE = 2;
const MAX_RANDOMIZE_ATTEMPTS = 40;

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = nextRngState(state);
    return rngUnit(state);
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const temp = result[index] as T;
    result[index] = result[swap] as T;
    result[swap] = temp;
  }
  return result;
}

function reachableKeys(
  grid: ReturnType<typeof parseStaticGrid>,
  starts: readonly TilePos[],
): Set<string> {
  const seen = new Set<string>();
  const queue: TilePos[] = [];
  for (const start of starts) {
    const startKey = tileKey(start);
    if (seen.has(startKey)) continue;
    seen.add(startKey);
    queue.push(start);
  }
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;
    for (const direction of [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ]) {
      const next = { x: current.x + direction.x, y: current.y + direction.y };
      const nextKey = tileKey(next);
      if (seen.has(nextKey)) continue;
      const kind: TileKind = tileAt(grid, next);
      if (kind === "hard") continue;
      seen.add(nextKey);
      queue.push(next);
    }
  }
  return seen;
}

function manhattan(a: TilePos, b: TilePos): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

const CARDINALS: readonly TilePos[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

function isOpenTile(grid: ReturnType<typeof parseStaticGrid>, tile: TilePos): boolean {
  if (!insideGrid(grid, tile)) return false;
  const kind = tileAt(grid, tile);
  return kind !== "hard" && !isSoftTile(kind);
}

function openNeighborCount(grid: ReturnType<typeof parseStaticGrid>, tile: TilePos): number {
  return CARDINALS.filter((direction) =>
    isOpenTile(grid, { x: tile.x + direction.x, y: tile.y + direction.y }),
  ).length;
}

function openRegionSize(grid: ReturnType<typeof parseStaticGrid>, start: TilePos): number {
  const seen = new Set<string>([tileKey(start)]);
  const queue: TilePos[] = [start];
  while (queue.length > 0) {
    const current = queue.shift() as TilePos;
    for (const direction of CARDINALS) {
      const next = { x: current.x + direction.x, y: current.y + direction.y };
      const key = tileKey(next);
      if (seen.has(key) || !isOpenTile(grid, next)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return seen.size;
}

const MIN_SPAWN_OPEN_REGION = 4;

/**
 * A monster boxed into a 1-tile pocket at spawn reads as a frozen statue and
 * can never join the hunt. Every spawn must open into a roamable open-floor
 * region; layouts that fail this are rejected before the validator runs.
 */
function spawnsCanRoam(layout: readonly string[], spawns: readonly { tile: TilePos }[]): boolean {
  const grid = parseStaticGrid(layout);
  return spawns.every(
    (spawn) =>
      openNeighborCount(grid, spawn.tile) >= 1 && openRegionSize(grid, spawn.tile) >= MIN_SPAWN_OPEN_REGION,
  );
}

interface CandidateTiles {
  softTiles: TilePos[];
  floorTiles: TilePos[];
}

function collectCandidates(
  layout: readonly string[],
  playerSpawns: readonly TilePos[],
  excludedSoftKeys: ReadonlySet<string>,
  minSpawnDistance: number,
): CandidateTiles {
  const grid = parseStaticGrid(layout);
  const reachable = reachableKeys(grid, playerSpawns);
  const softTiles: TilePos[] = [];
  const floorTiles: TilePos[] = [];
  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      const tile = { x, y };
      const key = tileKey(tile);
      if (!reachable.has(key)) continue;
      const kind = tileAt(grid, tile);
      if (isSoftTile(kind) && !excludedSoftKeys.has(key)) {
        softTiles.push(tile);
      } else if (kind === "floor") {
        const farFromSpawns = playerSpawns.every((spawn) => manhattan(tile, spawn) >= minSpawnDistance);
        if (farFromSpawns) floorTiles.push(tile);
      }
    }
  }
  return { softTiles, floorTiles };
}

function placeOnTiles<T extends string>(
  tiles: readonly TilePos[],
  types: readonly T[],
  count: number,
  random: () => number,
): { type: T; tile: TilePos }[] {
  const shuffledTypes = shuffled(types, random);
  const result: { type: T; tile: TilePos }[] = [];
  for (let index = 0; index < count && index < tiles.length; index += 1) {
    result.push({ type: shuffledTypes[index % shuffledTypes.length] as T, tile: tiles[index] as TilePos });
  }
  return result;
}

function typesOf<T extends { type: string }>(spawns: readonly T[]): T["type"][] {
  return spawns.map((spawn) => spawn.type);
}

function charForSoftKind(kind: SoftTileKind): string {
  return kind === "soft-cargo" ? "c" : "o";
}

/**
 * Scatters the original soft-block multiset over different interior tiles.
 * Hard tiles, spawn markers and the spawn safety zones stay fixed; every other
 * interior tile may flip between soft and floor, so the obstacle layout itself
 * differs between runs while block density is preserved.
 */
function randomizeSoftLayout(
  layout: readonly string[],
  spawns: readonly TilePos[],
  random: () => number,
): string[] {
  const grid = parseStaticGrid(layout);
  let cargoCount = 0;
  let organicCount = 0;
  const candidates: TilePos[] = [];
  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      const tile = { x, y };
      const kind = tileAt(grid, tile);
      if (kind === "hard") continue;
      if (kind === "soft-cargo") cargoCount += 1;
      if (kind === "soft-organic") organicCount += 1;
      const nearSpawn = spawns.some((spawn) => manhattan(tile, spawn) <= SPAWN_SAFE_MANHATTAN_DISTANCE);
      if (!nearSpawn) candidates.push(tile);
    }
  }

  const shuffledCandidates = shuffled(candidates, random);
  const softAssignments = new Map<string, SoftTileKind>();
  let index = 0;
  for (let n = 0; n < cargoCount && index < shuffledCandidates.length; n += 1, index += 1) {
    softAssignments.set(tileKey(shuffledCandidates[index] as TilePos), "soft-cargo");
  }
  for (let n = 0; n < organicCount && index < shuffledCandidates.length; n += 1, index += 1) {
    softAssignments.set(tileKey(shuffledCandidates[index] as TilePos), "soft-organic");
  }

  const spawnKeys = new Set(spawns.map((spawn) => tileKey(spawn)));
  const rows: string[] = [];
  for (let y = 0; y < grid.height; y += 1) {
    let row = "";
    for (let x = 0; x < grid.width; x += 1) {
      const tile = { x, y };
      const key = tileKey(tile);
      if (tileAt(grid, tile) === "hard") {
        row += "#";
      } else if (spawnKeys.has(key)) {
        row += layout[y]?.charAt(x) ?? ".";
      } else {
        const soft = softAssignments.get(key);
        row += soft ? charForSoftKind(soft) : ".";
      }
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Randomizes the solo reactor map for one run: the soft-block layout itself is
 * re-scattered, the exit hides under a random soft block (classic Bomberman
 * behavior), and powerups/enemies land in new positions. Counts and type
 * multisets are preserved; the result is validated against the full map
 * contract and retried with fresh entropy until valid. Falls back to the
 * original map only if no valid layout is found within the attempt budget.
 */
export function randomizeReactorMapPopulation<T extends GameMapRuntime>(
  map: T,
  seed: number,
): T {
  const random = createRandom(seed);
  for (let attempt = 0; attempt < MAX_RANDOMIZE_ATTEMPTS; attempt += 1) {
    const layout = randomizeSoftLayout(map.layout, [map.playerSpawn], random);
    const { softTiles, floorTiles } = collectCandidates(
      layout,
      [map.playerSpawn],
      new Set(),
      MIN_SOLO_ENEMY_SPAWN_DISTANCE,
    );
    const enoughSoft = softTiles.length >= map.hiddenPowerups.length + 1;
    const enoughFloor = floorTiles.length >= map.enemySpawns.length + map.pressureSpawns.length;
    if (!enoughSoft || !enoughFloor) continue;

    const shuffledSoft = shuffled(softTiles, random);
    const exitTile = shuffledSoft[0] as TilePos;
    const powerupTiles = shuffledSoft.slice(1);
    const enemyTiles = shuffled(floorTiles, random);
    const hiddenPowerups = placeOnTiles(powerupTiles, typesOf(map.hiddenPowerups), map.hiddenPowerups.length, random);
    const enemySpawns = placeOnTiles(enemyTiles, typesOf(map.enemySpawns), map.enemySpawns.length, random);
    const pressureSpawns = placeOnTiles(
      enemyTiles.slice(map.enemySpawns.length),
      typesOf(map.pressureSpawns),
      map.pressureSpawns.length,
      random,
    );
    if (!spawnsCanRoam(layout, [...enemySpawns, ...pressureSpawns])) continue;
    const candidate = {
      ...map,
      layout,
      exitTile,
      enemySpawns,
      hiddenPowerups,
      pressureSpawns,
      randomSeed: seed >>> 0,
    };
    if (validateMapDefinition(candidate as unknown as ReactorMapDefinition).length === 0) return candidate;
  }
  return map;
}

function mirrorX(x: number, width: number): number {
  return width - 1 - x;
}

function mirrorY(y: number, height: number): number {
  return height - 1 - y;
}

function isDigitMarker(char: string | undefined): boolean {
  return char !== undefined && char >= "1" && char <= "4";
}

interface QuadrantFrame {
  grid: ReturnType<typeof parseStaticGrid>;
  qxMax: number;
  qyMax: number;
}

/**
 * The deathmatch arena interior has even dimensions, so every interior tile
 * belongs to exactly one four-element mirror orbit. Randomizing inside the
 * top-left quadrant and mirroring through both axes yields a layout that is
 * fair for all four corner spawns by construction. Returns null when the
 * arena geometry cannot carry that symmetry (odd interior).
 */
function quadrantFrame(layout: readonly string[]): QuadrantFrame | null {
  const grid = parseStaticGrid(layout);
  const interiorWidth = grid.width - 2;
  const interiorHeight = grid.height - 2;
  if (interiorWidth % 2 !== 0 || interiorHeight % 2 !== 0) return null;
  return { grid, qxMax: interiorWidth / 2, qyMax: interiorHeight / 2 };
}

function inQuadrant(tile: TilePos, frame: QuadrantFrame): boolean {
  return tile.x >= 1 && tile.x <= frame.qxMax && tile.y >= 1 && tile.y <= frame.qyMax;
}

function randomizeSymmetricSoftLayout(
  layout: readonly string[],
  spawns: readonly TilePos[],
  random: () => number,
): string[] | null {
  const frame = quadrantFrame(layout);
  if (!frame) return null;
  const { grid, qxMax, qyMax } = frame;

  let cargoCount = 0;
  let organicCount = 0;
  const candidates: TilePos[] = [];
  for (let y = 1; y <= qyMax; y += 1) {
    for (let x = 1; x <= qxMax; x += 1) {
      const tile = { x, y };
      const kind = tileAt(grid, tile);
      if (kind === "hard") continue;
      if (kind === "soft-cargo") cargoCount += 1;
      if (kind === "soft-organic") organicCount += 1;
      const nearSpawn = spawns.some((spawn) => manhattan(tile, spawn) <= SPAWN_SAFE_MANHATTAN_DISTANCE);
      if (!nearSpawn) candidates.push(tile);
    }
  }
  if (candidates.length < cargoCount + organicCount) return null;

  const shuffledCandidates = shuffled(candidates, random);
  const softAssignments = new Map<string, SoftTileKind>();
  let index = 0;
  for (let n = 0; n < cargoCount && index < shuffledCandidates.length; n += 1, index += 1) {
    softAssignments.set(tileKey(shuffledCandidates[index] as TilePos), "soft-cargo");
  }
  for (let n = 0; n < organicCount && index < shuffledCandidates.length; n += 1, index += 1) {
    softAssignments.set(tileKey(shuffledCandidates[index] as TilePos), "soft-organic");
  }

  const rows: string[] = [];
  for (let y = 0; y < grid.height; y += 1) {
    let row = "";
    for (let x = 0; x < grid.width; x += 1) {
      const tile = { x, y };
      const original = layout[y]?.charAt(x);
      if (tileAt(grid, tile) === "hard") {
        row += "#";
      } else if (isDigitMarker(original)) {
        row += original as string;
      } else {
        const source = inQuadrant(tile, frame)
          ? tile
          : {
              x: x > qxMax ? mirrorX(x, grid.width) : x,
              y: y > qyMax ? mirrorY(y, grid.height) : y,
            };
        const soft = softAssignments.get(tileKey(source));
        row += soft ? charForSoftKind(soft) : ".";
      }
    }
    rows.push(row);
  }
  return rows;
}

/**
 * Picks count/4 positions per type inside the quadrant and mirrors them
 * through both axes, so every spawn quadrant offers the same resources and
 * hazards. Returns null when a type count is not divisible by four or the
 * quadrant offers too few candidate tiles.
 */
function placeSymmetric<T extends string>(
  candidateTiles: readonly TilePos[],
  types: readonly T[],
  frame: QuadrantFrame,
  random: () => number,
): { type: T; tile: TilePos }[] | null {
  const counts = new Map<T, number>();
  for (const type of types) counts.set(type, (counts.get(type) ?? 0) + 1);
  for (const count of counts.values()) {
    if (count % 4 !== 0) return null;
  }
  const perQuadrantTotal = types.length / 4;
  if (!Number.isInteger(perQuadrantTotal) || candidateTiles.length < perQuadrantTotal) return null;

  const picked = shuffled(candidateTiles, random).slice(0, perQuadrantTotal);
  const perQuadrantTypes: T[] = [];
  for (const [type, count] of counts) {
    for (let n = 0; n < count / 4; n += 1) perQuadrantTypes.push(type);
  }
  const shuffledTypes = shuffled(perQuadrantTypes, random);

  const result: { type: T; tile: TilePos }[] = [];
  const { grid } = frame;
  for (let index = 0; index < picked.length; index += 1) {
    const tile = picked[index] as TilePos;
    const type = shuffledTypes[index % shuffledTypes.length] as T;
    for (const fx of [false, true]) {
      for (const fy of [false, true]) {
        result.push({
          type,
          tile: {
            x: fx ? mirrorX(tile.x, grid.width) : tile.x,
            y: fy ? mirrorY(tile.y, grid.height) : tile.y,
          },
        });
      }
    }
  }
  return result;
}

/**
 * Randomizes the deathmatch arena for one round under four-spawn mirror
 * fairness: the soft-block layout itself is re-scattered inside the top-left
 * quadrant and mirrored through both axes, then powerups and monsters are
 * placed in mirrored orbits so every corner spawn faces identical conditions.
 * Type multisets and counts are preserved; every candidate is validated
 * against the full arena contract and retried with fresh entropy. Falls back
 * to the original arena only if no valid symmetric layout is found within the
 * attempt budget.
 */
export function randomizeDeathmatchArenaPopulation<T extends DeathmatchMapRuntime>(
  arena: T,
  seed: number,
): T {
  const random = createRandom(seed);
  for (let attempt = 0; attempt < MAX_RANDOMIZE_ATTEMPTS; attempt += 1) {
    const layout = randomizeSymmetricSoftLayout(arena.layout, arena.playerSpawns, random);
    if (!layout) return arena;
    const frame = quadrantFrame(layout);
    if (!frame) return arena;

    const grid = parseStaticGrid(layout);
    const softTiles: TilePos[] = [];
    const floorTiles: TilePos[] = [];
    for (let y = 1; y <= frame.qyMax; y += 1) {
      for (let x = 1; x <= frame.qxMax; x += 1) {
        const tile = { x, y };
        const kind = tileAt(grid, tile);
        if (isSoftTile(kind)) {
          softTiles.push(tile);
        } else if (kind === "floor") {
          const farFromSpawns = arena.playerSpawns.every(
            (spawn) => manhattan(tile, spawn) >= MIN_DEATHMATCH_MONSTER_SPAWN_DISTANCE,
          );
          if (farFromSpawns) floorTiles.push(tile);
        }
      }
    }

    const symmetricSpawns = arena.monsterSpawns.filter((spawn) => spawn.type !== "broodmass");
    const broodmassCount = arena.monsterSpawns.length - symmetricSpawns.length;
    const hiddenPowerups = placeSymmetric(softTiles, typesOf(arena.hiddenPowerups), frame, random);
    const monsterSpawns = placeSymmetric(floorTiles, typesOf(symmetricSpawns), frame, random);
    if (!hiddenPowerups || !monsterSpawns) return arena;

    if (broodmassCount > 0) {
      const occupied = new Set(monsterSpawns.map((spawn) => tileKey(spawn.tile)));
      const loneCandidates: TilePos[] = [];
      for (let y = 1; y < grid.height - 1; y += 1) {
        for (let x = 1; x < grid.width - 1; x += 1) {
          const tile = { x, y };
          if (tileAt(grid, tile) !== "floor") continue;
          if (occupied.has(tileKey(tile))) continue;
          const farFromSpawns = arena.playerSpawns.every(
            (spawn) => manhattan(tile, spawn) >= MIN_DEATHMATCH_MONSTER_SPAWN_DISTANCE,
          );
          if (farFromSpawns) loneCandidates.push(tile);
        }
      }
      const picks = shuffled(loneCandidates, random).slice(0, broodmassCount);
      if (picks.length < broodmassCount) continue;
      for (const tile of picks) {
        monsterSpawns.push({ type: "broodmass" as typeof symmetricSpawns[number]["type"], tile });
      }
    }

    if (!spawnsCanRoam(layout, monsterSpawns)) continue;
    const candidate = {
      ...arena,
      layout,
      hiddenPowerups,
      monsterSpawns,
      randomSeed: seed >>> 0,
    };
    if (
      validateDeathmatchArenaDefinition(candidate as unknown as DeathmatchArenaDefinition).length === 0
    ) {
      return candidate;
    }
  }
  return arena;
}

/** Non-cryptographic seed source for match-start population rolls. */
export function rollPopulationSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}
