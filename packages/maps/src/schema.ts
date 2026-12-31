import {
  CLASSIC_RULESET,
  computeBlastTiles,
  isSoftTile,
  parseStaticGrid,
  softKindOf,
  tileAt,
  type GameMapRuntime,
  type TileKind,
  type TilePos,
} from "@bmbdm/game-core";

export interface ReactorMapDefinition extends GameMapRuntime {
  id: string;
  version: string;
  name: string;
  tileSizeMeters: number;
}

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

export function validateMapDefinition(map: ReactorMapDefinition): string[] {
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

  const spawnMarkers = map.layout.join("").split("").filter((char) => char === "P").length;
  if (spawnMarkers !== 1) errors.push(`expected exactly one P spawn marker, found ${spawnMarkers}`);
  const marked = map.layout[map.playerSpawn.y]?.[map.playerSpawn.x];
  if (marked !== "P") errors.push("playerSpawn does not match the P marker");

  const occupiedPowerups = new Set<string>();
  for (const powerup of map.hiddenPowerups) {
    const kind = tileAt(grid, powerup.tile);
    if (!isSoftTile(kind)) errors.push(`powerup ${powerup.type} is not hidden under a soft block`);
    const powerupKey = key(powerup.tile);
    if (occupiedPowerups.has(powerupKey)) errors.push(`multiple powerups at ${powerupKey}`);
    occupiedPowerups.add(powerupKey);
  }

  if (!isSoftTile(tileAt(grid, map.exitTile))) errors.push("exit is not hidden under a soft block");
  if (occupiedPowerups.has(key(map.exitTile))) errors.push("exit and powerup share a tile");

  const softBlocks: Record<string, ReturnType<typeof softKindOf>> = {};
  for (let y = 0; y < grid.height; y += 1) {
    for (let x = 0; x < grid.width; x += 1) {
      const kind = tileAt(grid, { x, y });
      if (isSoftTile(kind)) softBlocks[key({ x, y })] = softKindOf(kind);
    }
  }
  const initialBlastKeys = new Set(
    computeBlastTiles(grid, softBlocks, map.playerSpawn, CLASSIC_RULESET.initialBlastRange).map(key),
  );
  const floorEscapeTiles = [...reachableTiles(grid, map.playerSpawn, (kind) => kind === "floor")].filter(
    (tile) => !initialBlastKeys.has(tile),
  );
  if (floorEscapeTiles.length === 0) errors.push("player spawn has no floor escape outside the initial bomb blast");

  const reachable = reachableTiles(grid, map.playerSpawn, (kind) => kind !== "hard");
  if (!reachable.has(key(map.exitTile))) errors.push("exit is unreachable even after soft blocks are removed");
  for (const powerup of map.hiddenPowerups) {
    if (!reachable.has(key(powerup.tile))) errors.push(`powerup ${powerup.type} is unreachable`);
  }

  for (const spawn of [...map.enemySpawns, ...map.pressureSpawns]) {
    if (tileAt(grid, spawn.tile) !== "floor") {
      errors.push(`${spawn.type} spawn at ${key(spawn.tile)} is not floor`);
    } else if (!reachable.has(key(spawn.tile))) {
      errors.push(`${spawn.type} spawn at ${key(spawn.tile)} is unreachable`);
    }
  }
  if (map.enemySpawns.length === 0) errors.push("map has no initial enemies");
  if (!Number.isInteger(map.randomSeed) || map.randomSeed < 0) errors.push("randomSeed must be a non-negative integer");
  if (map.tileSizeMeters <= 0) errors.push("tileSizeMeters must be positive");
  return errors;
}
