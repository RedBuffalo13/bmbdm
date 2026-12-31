import type { DeathmatchSnapshotState, EnemySnapshot, PlayerSnapshot } from "@bmbdm/net-protocol";
import type { Vec2 } from "@bmbdm/game-core";

interface TimedSnapshot {
  receivedAt: number;
  state: DeathmatchSnapshotState;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function lerp(from: number, to: number, alpha: number): number {
  return from + (to - from) * alpha;
}

function lerpVec2(from: Vec2, to: Vec2, alpha: number): Vec2 {
  return { x: lerp(from.x, to.x, alpha), y: lerp(from.y, to.y, alpha) };
}

function lerpAngle(from: number, to: number, alpha: number): number {
  const turn = Math.PI * 2;
  let delta = (to - from) % turn;
  if (delta > Math.PI) delta -= turn;
  if (delta < -Math.PI) delta += turn;
  return from + delta * alpha;
}

function interpolatePlayer(
  previous: PlayerSnapshot,
  latest: PlayerSnapshot,
  alpha: number,
): PlayerSnapshot {
  return {
    ...latest,
    position: lerpVec2(previous.position, latest.position, alpha),
    yaw: lerpAngle(previous.yaw, latest.yaw, alpha),
  };
}

function interpolateEnemy(
  previous: EnemySnapshot,
  latest: EnemySnapshot,
  alpha: number,
): EnemySnapshot {
  return {
    ...latest,
    position: lerpVec2(previous.position, latest.position, alpha),
    direction: { ...latest.direction },
  };
}

export class SnapshotInterpolator {
  private snapshots: TimedSnapshot[] = [];

  clear(): void {
    this.snapshots = [];
  }

  add(state: DeathmatchSnapshotState, receivedAt = performance.now()): void {
    this.snapshots.push({ receivedAt, state });
    if (this.snapshots.length > 12) this.snapshots.splice(0, this.snapshots.length - 12);
  }

  latest(): DeathmatchSnapshotState | null {
    return this.snapshots.at(-1)?.state ?? null;
  }

  sample(now = performance.now()): DeathmatchSnapshotState | null {
    const latest = this.snapshots.at(-1);
    if (!latest) return null;
    const previous = this.snapshots.at(-2);
    if (!previous) return latest.state;

    const interval = Math.max(1, latest.receivedAt - previous.receivedAt);
    const alpha = clamp01((now - latest.receivedAt) / interval);
    return this.interpolate(previous.state, latest.state, alpha);
  }

  private interpolate(
    previous: DeathmatchSnapshotState,
    latest: DeathmatchSnapshotState,
    alpha: number,
  ): DeathmatchSnapshotState {
    const players = latest.players.map((player) => {
      const before = previous.players.find((candidate) => candidate.slot === player.slot);
      return before ? interpolatePlayer(before, player, alpha) : { ...player, position: { ...player.position } };
    });
    const enemies = latest.enemies.map((enemy) => {
      const before = previous.enemies.find((candidate) => candidate.id === enemy.id);
      return before ? interpolateEnemy(before, enemy, alpha) : { ...enemy, position: { ...enemy.position } };
    });

    return {
      ...latest,
      players,
      enemies,
      softBlocks: latest.softBlocks,
      bombs: latest.bombs,
      explosions: latest.explosions,
      monsterRespawns: latest.monsterRespawns,
      powerups: latest.powerups,
    };
  }
}
