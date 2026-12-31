import type { TilePos, Vec2 } from "../grid/types.js";

const EPSILON = 0.0001;

export type SolidTilePredicate = (tile: TilePos) => boolean;

export function circleIntersectsTile(point: Vec2, radius: number, tile: TilePos): boolean {
  const nearestX = Math.max(tile.x, Math.min(point.x, tile.x + 1));
  const nearestY = Math.max(tile.y, Math.min(point.y, tile.y + 1));
  const dx = point.x - nearestX;
  const dy = point.y - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

export function circleCollidesTiles(
  position: Vec2,
  radius: number,
  isSolidTile: SolidTilePredicate,
): boolean {
  const minX = Math.floor(position.x - radius);
  const maxX = Math.floor(position.x + radius);
  const minY = Math.floor(position.y - radius);
  const maxY = Math.floor(position.y + radius);
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const tile = { x, y };
      if (isSolidTile(tile) && circleIntersectsTile(position, radius, tile)) return true;
    }
  }
  return false;
}

export function moveCircleWithCollision(
  position: Vec2,
  dx: number,
  dy: number,
  radius: number,
  isSolidTile: SolidTilePredicate,
): void {
  if (dx !== 0) {
    position.x += dx;
    if (circleCollidesTiles(position, radius, isSolidTile)) {
      if (dx > 0) position.x = Math.floor(position.x + radius) - radius - EPSILON;
      else position.x = Math.floor(position.x - radius) + 1 + radius + EPSILON;
    }
  }
  if (dy !== 0) {
    position.y += dy;
    if (circleCollidesTiles(position, radius, isSolidTile)) {
      if (dy > 0) position.y = Math.floor(position.y + radius) - radius - EPSILON;
      else position.y = Math.floor(position.y - radius) + 1 + radius + EPSILON;
    }
  }
}
