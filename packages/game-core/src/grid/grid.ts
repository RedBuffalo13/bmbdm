import type { SoftBlockKind, SoftTileKind, TileKind, TilePos } from "./types.js";

export interface StaticGrid {
  width: number;
  height: number;
  tiles: TileKind[][];
}

export function tileKey(pos: TilePos): string {
  return `${pos.x},${pos.y}`;
}

export function sameTile(a: TilePos, b: TilePos): boolean {
  return a.x === b.x && a.y === b.y;
}

export function tileOf(point: { x: number; y: number }): TilePos {
  return { x: Math.floor(point.x), y: Math.floor(point.y) };
}

export function tileCenter(pos: TilePos): { x: number; y: number } {
  return { x: pos.x + 0.5, y: pos.y + 0.5 };
}

export function insideGrid(grid: StaticGrid, pos: TilePos): boolean {
  return pos.x >= 0 && pos.y >= 0 && pos.x < grid.width && pos.y < grid.height;
}

export function tileAt(grid: StaticGrid, pos: TilePos): TileKind {
  if (!insideGrid(grid, pos)) return "hard";
  const row = grid.tiles[pos.y];
  return row?.[pos.x] ?? "hard";
}

export function isSoftTile(kind: TileKind): kind is SoftTileKind {
  return kind === "soft-cargo" || kind === "soft-organic";
}

export function softKindOf(kind: SoftTileKind): SoftBlockKind {
  return kind === "soft-organic" ? "organic" : "cargo";
}

export function parseStaticGrid(rows: readonly string[]): StaticGrid {
  if (rows.length === 0) throw new Error("map layout is empty");
  const width = rows[0]?.length ?? 0;
  if (width === 0) throw new Error("map layout has an empty first row");

  const tiles = rows.map((row, y) => {
    if (row.length !== width) {
      throw new Error(`map row ${y} has width ${row.length}; expected ${width}`);
    }
    return [...row].map((char): TileKind => {
      if (char === "#") return "hard";
      if (char === "c") return "soft-cargo";
      if (char === "o") return "soft-organic";
      if (char === "." || char === "P" || /^[1-4]$/.test(char)) return "floor";
      throw new Error(`unsupported map tile character ${JSON.stringify(char)}`);
    });
  });

  return { width, height: rows.length, tiles };
}
