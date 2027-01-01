export interface TilePos {
  x: number;
  y: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export type SoftTileKind = "soft-cargo" | "soft-organic";
export type TileKind = "floor" | "hard" | SoftTileKind;
export type SoftBlockKind = "cargo" | "organic";
export type PowerUpType = "bomb-capacity" | "blast-range" | "speed" | "bomb-kick";
export type EnemyType = "shambler" | "crawler" | "broodmass";
export type BombKind = "plasma" | "slime";
export type GameStatus = "running" | "victory" | "defeat";
