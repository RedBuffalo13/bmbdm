import {
  CLASSIC_RULESET,
  computeBlastTiles,
  isSoftTile,
  parseStaticGrid,
  softKindOf,
  tileAt,
  type DeathmatchMapRuntime,
  type TileKind,
  type TilePos,
} from "@bmbdm/game-core";

export interface DeathmatchArenaDefinition extends DeathmatchMapRuntime {
  id: string;
  version: string;
  name: string;
  tileSizeMeters: number;
}

const MIN_MONSTER_PLAYER_SPAWN_DISTANCE = 5;

function key(pos: TilePos): string {
  return `${pos.x},${pos.y}`;
}

function reachableTiles(
  grid: ReturnType<typeof parseStaticGrid>,
  startTile: TilePos,
  canEnter: (kind: TileKind) => boolean,
): Set<string> {
  const seen = new Set<string>([key(startTile)]);
  const queue = [startTile];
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
      const nextKey = key(next);
      if (seen.has(nextKey) || !canEnter(tileAt(grid, next))) continue;
      seen.add(nextKey);
      queue.push(next);
    }
  }
  return seen;
}

export function validateDeathmatchArenaDefinition(map: DeathmatchArenaDefinition): string[] {
  const errors: string[] = [];
  let grid: ReturnType<typeof parseStaticGrid>;
  try {
    grid = parseStaticGrid(map.layout);
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }

  for (let x = 0; x < grid.width; x += 1) {
    if (tileAt(grid, { x, y: 0 }) !== "hard") errors.push(`top boundary tile ${x},0 is not hard`);
    if (tileAt(grid, { x, y: grid.height - 1 }) !== "hard") {
      errors.push(`bottom boundary tile ${x},${grid.height - 1} is not hard`);
    }
  }
  for (let y = 0; y < grid.height; y += 1) {
    if (tileAt(grid, { x: 0, y }) !== "hard") errors.push(`left boundary tile 0,${y} is not hard`);
    if (tileAt(grid, { x: grid.width - 1, y }) !== "hard") {
      errors.push(`right boundary tile ${grid.width - 1},${y} is not hard`);
    }
  }

  if (map.playerSpawns.length !== 4) {
    errors.push(`expected exactly four player spawns, found ${map.playerSpawns.length}`);
  }
  const spawnKeys = new Set<string>();
  const softBlocks: Record<string, ReturnType<typeof softKindOf>> = {};
  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      const kind = tileAt(grid, { x, y });
      if (isSoftTile(kind)) softBlocks[key({ x, y })] = softKindOf(kind);
    }
  }

  for (const [slot, spawn] of map.playerSpawns.entries()) {
    const spawnKey = key(spawn);
    if (spawnKeys.has(spawnKey)) errors.push(`duplicate player spawn at ${spawnKey}`);
    spawnKeys.add(spawnKey);
    if (tileAt(grid, spawn) !== "floor") errors.push(`player spawn ${slot} is not floor`);
    const expectedMarker = String(slot + 1);
    if (map.layout[spawn.y]?.[spawn.x] !== expectedMarker) {
      errors.push(`player spawn ${slot} does not match layout marker ${expectedMarker}`);
    }

    const initialBlastKeys = new Set(
      computeBlastTiles(grid, softBlocks, spawn, CLASSIC_RULESET.initialBlastRange).map(key),
    );
    const floorEscapeTiles = [...reachableTiles(grid, spawn, (kind) => kind === "floor")].filter(
      (tile) => !initialBlastKeys.has(tile),
    );
    if (floorEscapeTiles.length === 0) {
      errors.push(`player spawn ${slot} has no floor escape outside the initial bomb blast`);
    }
  }

  const firstSpawn = map.playerSpawns[0];
  if (firstSpawn) {
    const floorComponent = reachableTiles(grid, firstSpawn, (kind) => kind === "floor");
    for (const [slot, spawn] of map.playerSpawns.entries()) {
      if (!floorComponent.has(key(spawn))) {
        errors.push(`player spawn ${slot} is not connected to spawn 0 through initial floor tiles`);
      }
    }
  }

  const reachableAfterDestruction = new Set<string>();
  for (const spawn of map.playerSpawns) {
    for (const tile of reachableTiles(grid, spawn, (kind) => kind !== "hard")) {
      reachableAfterDestruction.add(tile);
    }
  }

  const occupiedPowerups = new Set<string>();
  for (const powerup of map.hiddenPowerups) {
    const kind = tileAt(grid, powerup.tile);
    if (!isSoftTile(kind)) errors.push(`powerup ${powerup.type} is not hidden under a soft block`);
    const powerupKey = key(powerup.tile);
    if (occupiedPowerups.has(powerupKey)) errors.push(`multiple powerups at ${powerupKey}`);
    occupiedPowerups.add(powerupKey);
    if (!reachableAfterDestruction.has(powerupKey)) {
      errors.push(`powerup ${powerup.type} at ${powerupKey} is unreachable`);
    }
  }

  const monsterSpawnKeys = new Set<string>();
  for (const spawn of map.monsterSpawns) {
    const spawnKey = key(spawn.tile);
    if (monsterSpawnKeys.has(spawnKey)) errors.push(`duplicate monster spawn at ${spawnKey}`);
    monsterSpawnKeys.add(spawnKey);
    if (tileAt(grid, spawn.tile) !== "floor") {
      errors.push(`${spawn.type} spawn at ${spawnKey} is not floor`);
    } else if (!reachableAfterDestruction.has(spawnKey)) {
      errors.push(`${spawn.type} spawn at ${spawnKey} is unreachable`);
    }
    for (const [slot, playerSpawn] of map.playerSpawns.entries()) {
      const distance = Math.abs(spawn.tile.x - playerSpawn.x) + Math.abs(spawn.tile.y - playerSpawn.y);
      if (distance < MIN_MONSTER_PLAYER_SPAWN_DISTANCE) {
        errors.push(
          `${spawn.type} spawn at ${spawnKey} is only ${distance} tiles from player spawn ${slot}`,
        );
      }
    }
  }
  if (map.monsterSpawns.length === 0) errors.push("arena has no initial monsters");
  if (!Number.isInteger(map.randomSeed) || map.randomSeed < 0) {
    errors.push("randomSeed must be a non-negative integer");
  }
  if (map.tileSizeMeters <= 0) errors.push("tileSizeMeters must be positive");
  return errors;
}
