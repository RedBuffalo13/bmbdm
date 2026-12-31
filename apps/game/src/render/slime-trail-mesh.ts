import * as THREE from "three";
import type { TilePos } from "@bmbdm/game-core";
import { logicalToWorldX, logicalToWorldZ, TILE_SIZE_METERS } from "../world/transform.js";

function hash01(x: number, y: number, salt: number): number {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

interface GeometryAccum {
  positions: number[];
  colors: number[];
  indices: number[];
}

function addPuddle(
  accum: GeometryAccum,
  cx: number,
  cz: number,
  radius: number,
  peakHeight: number,
  seedX: number,
  seedY: number,
  salt: number,
  segments: number,
  brightnessScale: number,
): void {
  const harmonics: { k: number; phase: number; amp: number }[] = [];
  for (let h = 0; h < 3; h += 1) {
    harmonics.push({
      k: 2 + Math.floor(hash01(seedX, seedY, salt + h * 11) * 3),
      phase: hash01(seedX, seedY, salt + h * 13) * Math.PI * 2,
      amp: 0.06 + hash01(seedX, seedY, salt + h * 17) * 0.09,
    });
  }
  const radiusAt = (theta: number): number => {
    let r = 1;
    for (const harmonic of harmonics) r += harmonic.amp * Math.sin(theta * harmonic.k + harmonic.phase);
    return radius * Math.max(0.68, r);
  };

  const base = accum.positions.length / 3;
  const edgeY = 0.008;
  accum.positions.push(cx, peakHeight, cz);
  accum.colors.push(brightnessScale, brightnessScale, brightnessScale);

  for (let i = 0; i < segments; i += 1) {
    const jitter = (hash01(seedX, seedY, salt + 101 + i) - 0.5) * 0.09;
    const theta = (i / segments) * Math.PI * 2 + jitter;
    const r = radiusAt(theta) * 0.55;
    const heightNoise = (hash01(seedX, seedY, salt + 201 + i) - 0.5) * peakHeight * 0.22;
    accum.positions.push(cx + Math.cos(theta) * r, peakHeight * 0.55 + heightNoise, cz + Math.sin(theta) * r);
    const brightness = brightnessScale * (0.74 + hash01(seedX, seedY, salt + 301 + i) * 0.12);
    accum.colors.push(brightness, brightness, brightness);
  }

  for (let i = 0; i < segments; i += 1) {
    const jitter = (hash01(seedX, seedY, salt + 101 + i) - 0.5) * 0.09;
    const theta = (i / segments) * Math.PI * 2 + jitter;
    const r = radiusAt(theta);
    accum.positions.push(cx + Math.cos(theta) * r, edgeY, cz + Math.sin(theta) * r);
    accum.colors.push(0, 0, 0);
  }

  for (let i = 0; i < segments; i += 1) {
    const next = (i + 1) % segments;
    const ring1A = base + 1 + i;
    const ring1B = base + 1 + next;
    const ring2A = base + 1 + segments + i;
    const ring2B = base + 1 + segments + next;
    accum.indices.push(base, ring1A, ring1B);
    accum.indices.push(ring1A, ring2A, ring1B);
    accum.indices.push(ring1B, ring2A, ring2B);
  }
}

function addConnector(
  accum: GeometryAccum,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  seedX: number,
  seedY: number,
  salt: number,
): void {
  const stations = 5;
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const length = Math.hypot(dx, dz);
  if (length < 0.01) return;
  const perpX = -dz / length;
  const perpZ = dx / length;

  const base = accum.positions.length / 3;
  for (let s = 0; s < stations; s += 1) {
    const t = 0.1 + (s / (stations - 1)) * 0.8;
    const spineX = fromX + dx * t;
    const spineZ = fromZ + dz * t;
    const widthNoise = 0.75 + hash01(seedX, seedY, salt + 401 + s) * 0.5;
    const halfWidth = TILE_SIZE_METERS * (0.075 + 0.095 * Math.sin(t * Math.PI)) * widthNoise;
    const arch = 0.013 + 0.014 * Math.sin(t * Math.PI) + (hash01(seedX, seedY, salt + 501 + s) - 0.5) * 0.006;
    const wobble = (hash01(seedX, seedY, salt + 601 + s) - 0.5) * halfWidth * 1.3;
    const centerX = spineX + perpX * wobble;
    const centerZ = spineZ + perpZ * wobble;

    accum.positions.push(centerX - perpX * halfWidth, 0.008, centerZ - perpZ * halfWidth);
    accum.colors.push(0, 0, 0);
    const spineBrightness = 0.3 + hash01(seedX, seedY, salt + 701 + s) * 0.12;
    accum.positions.push(centerX, arch, centerZ);
    accum.colors.push(spineBrightness, spineBrightness, spineBrightness);
    accum.positions.push(centerX + perpX * halfWidth, 0.008, centerZ + perpZ * halfWidth);
    accum.colors.push(0, 0, 0);
  }

  for (let s = 0; s < stations - 1; s += 1) {
    const a = base + s * 3;
    const b = base + (s + 1) * 3;
    accum.indices.push(a, b, a + 1);
    accum.indices.push(b, b + 1, a + 1);
    accum.indices.push(a + 1, b + 1, a + 2);
    accum.indices.push(b + 1, b + 2, a + 2);
  }
}

export function buildSlimeTrailGeometry(tiles: readonly TilePos[]): THREE.BufferGeometry | null {
  if (tiles.length === 0) return null;
  const accum: GeometryAccum = { positions: [], colors: [], indices: [] };
  const centers: { x: number; z: number; tile: TilePos }[] = [];

  tiles.forEach((tile, index) => {
    const cx = logicalToWorldX(tile.x + 0.5);
    const cz = logicalToWorldZ(tile.y + 0.5);
    centers.push({ x: cx, z: cz, tile });
    const ageScale = index === 0 ? 1 : 0.82;
    const radius = TILE_SIZE_METERS * (0.4 + hash01(tile.x, tile.y, 7) * 0.07);
    addPuddle(accum, cx, cz, radius, 0.052 * ageScale + 0.012, tile.x, tile.y, 1000 + index * 31, 18, ageScale);

    const dropletCount = 2 + Math.floor(hash01(tile.x, tile.y, 23) * 2);
    for (let d = 0; d < dropletCount; d += 1) {
      const angle = hash01(tile.x, tile.y, 811 + d * 3) * Math.PI * 2;
      const distance = radius * (1.05 + hash01(tile.x, tile.y, 823 + d * 5) * 0.35);
      const dropRadius = TILE_SIZE_METERS * (0.028 + hash01(tile.x, tile.y, 827 + d * 7) * 0.026);
      addPuddle(
        accum,
        cx + Math.cos(angle) * distance,
        cz + Math.sin(angle) * distance,
        dropRadius,
        0.016 + hash01(tile.x, tile.y, 829 + d) * 0.012,
        tile.x + d * 3 + 1,
        tile.y + d * 5 + 2,
        2000 + index * 37 + d * 3,
        10,
        ageScale * 0.75,
      );
    }
  });

  for (let i = 0; i + 1 < centers.length; i += 1) {
    const newer = centers[i];
    const older = centers[i + 1];
    if (!newer || !older) continue;
    const manhattan = Math.abs(newer.tile.x - older.tile.x) + Math.abs(newer.tile.y - older.tile.y);
    if (manhattan !== 1) continue;
    addConnector(
      accum,
      older.x,
      older.z,
      newer.x,
      newer.z,
      newer.tile.x * 3 + older.tile.x,
      newer.tile.y * 3 + older.tile.y,
      3000 + i * 41,
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(accum.positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(accum.colors, 3));
  geometry.setIndex(accum.indices);
  geometry.computeVertexNormals();
  return geometry;
}
