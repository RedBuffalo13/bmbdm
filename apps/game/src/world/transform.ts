export const TILE_SIZE_METERS = 2;
export const PLAYER_EYE_HEIGHT_METERS = 1.62;

export function logicalToWorldX(x: number): number {
  return x * TILE_SIZE_METERS;
}

export function logicalToWorldZ(y: number): number {
  return y * TILE_SIZE_METERS;
}
