import {
  DEATHMATCH_RULESET,
  insideGrid,
  moveCircleWithCollision,
  parseStaticGrid,
  sameTile,
  tileAt,
  tileKey,
  type StaticGrid,
  type TilePos,
  type Vec2,
} from "@bmbdm/game-core";
import type { DeathmatchSnapshotState, PlayerSnapshot } from "@bmbdm/net-protocol";

const SNAP_DISTANCE_TILES = 1.5;
const OFFSET_RECOVERY_PER_SECOND = 9;

export class LocalMotionPredictor {
  private readonly grid: StaticGrid;
  private predictedPosition: Vec2 | null = null;
  private visualOffset: Vec2 = { x: 0, y: 0 };
  private wasAlive: boolean | null = null;

  constructor(
    layout: readonly string[],
    private readonly playerSlot: number,
  ) {
    this.grid = parseStaticGrid(layout);
  }

  reset(): void {
    this.predictedPosition = null;
    this.visualOffset = { x: 0, y: 0 };
    this.wasAlive = null;
  }

  observeAuthoritative(player: PlayerSnapshot): void {
    const respawned = this.wasAlive === false && player.alive;
    this.wasAlive = player.alive;
    if (!this.predictedPosition || respawned) {
      this.predictedPosition = { ...player.position };
      this.visualOffset = { x: 0, y: 0 };
      return;
    }

    const renderedBefore = this.position();
    if (!renderedBefore) {
      this.predictedPosition = { ...player.position };
      this.visualOffset = { x: 0, y: 0 };
      return;
    }

    const teleportDistance = Math.hypot(
      renderedBefore.x - player.position.x,
      renderedBefore.y - player.position.y,
    );
    if (teleportDistance >= SNAP_DISTANCE_TILES) {
      this.predictedPosition = { ...player.position };
      this.visualOffset = { x: 0, y: 0 };
      return;
    }

    this.visualOffset = {
      x: renderedBefore.x - player.position.x,
      y: renderedBefore.y - player.position.y,
    };
    this.predictedPosition = { ...player.position };
  }

  advance(
    dtSeconds: number,
    input: { moveX: number; moveY: number; sprint: boolean },
    world: DeathmatchSnapshotState,
  ): void {
    const player = world.players.find((candidate) => candidate.slot === this.playerSlot);
    if (!this.predictedPosition || !player?.alive) return;

    const inputLength = Math.hypot(input.moveX, input.moveY);
    if (inputLength > 0) {
      const scale = inputLength > 1 ? 1 / inputLength : 1;
      const speed = player.speedTilesPerSecond * (input.sprint ? DEATHMATCH_RULESET.sprintSpeedMultiplier : 1);
      moveCircleWithCollision(
        this.predictedPosition,
        input.moveX * scale * speed * dtSeconds,
        input.moveY * scale * speed * dtSeconds,
        DEATHMATCH_RULESET.playerRadius,
        (tile) => this.isSolidTile(tile, world),
      );
    }

    const decay = Math.exp(-OFFSET_RECOVERY_PER_SECOND * dtSeconds);
    this.visualOffset.x *= decay;
    this.visualOffset.y *= decay;
    if (Math.hypot(this.visualOffset.x, this.visualOffset.y) < 0.001) {
      this.visualOffset = { x: 0, y: 0 };
    }
  }

  position(): Vec2 | null {
    if (!this.predictedPosition) return null;
    return {
      x: this.predictedPosition.x + this.visualOffset.x,
      y: this.predictedPosition.y + this.visualOffset.y,
    };
  }

  private isSolidTile(tile: TilePos, world: DeathmatchSnapshotState): boolean {
    if (!insideGrid(this.grid, tile) || tileAt(this.grid, tile) === "hard") return true;
    if (world.softBlocks[tileKey(tile)]) return true;
    return world.bombs.some(
      (bomb) => sameTile(bomb.tile, tile) && !bomb.passThroughSlots.includes(this.playerSlot),
    );
  }
}
