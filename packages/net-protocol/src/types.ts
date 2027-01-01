import type {
  BombKind,
  DeathmatchEvent,
  DeathmatchResult,
  DeathmatchStatus,
  EnemyType,
  PowerUpType,
  SoftBlockKind,
  TilePos,
  Vec2,
} from "@bmbdm/game-core";

export const NET_PROTOCOL_VERSION = 5;
export const RECONNECT_GRACE_TICKS = 1800;
export const ROUND_READY_TIMEOUT_TICKS = 900;
export const MAX_PLAYER_NAME_LENGTH = 18;
export const MAX_CLIENT_MESSAGE_BYTES = 1024;
export const MAX_SERVER_MESSAGE_BYTES = 65536;
export const SNAPSHOT_INTERVAL_TICKS = 3;
export const ROUND_RESET_TICKS = 300;
export const MAX_ROOM_PLAYERS = 4;
export const MAX_ROOM_CODE_LENGTH = 12;

export const PLAYER_ACCENTS = Object.freeze(["cyan", "orange", "violet", "lime"] as const);
export type SuitAccent = (typeof PLAYER_ACCENTS)[number];

export interface RosterEntry {
  slot: number;
  name: string;
  accent: SuitAccent;
}

export interface PlayerSnapshot {
  slot: number;
  position: Vec2;
  alive: boolean;
  connected: boolean;
  respawnTicksRemaining: number;
  spawnProtectionTicks: number;
  bombCapacity: number;
  blastRange: number;
  speedTilesPerSecond: number;
  bombKick: boolean;
  frags: number;
  deaths: number;
  lastInputSeq: number;
  yaw: number;
}

export interface BombSnapshot {
  id: number;
  ownerSlot: number | null;
  tile: TilePos;
  remainingTicks: number;
  range: number;
  passThroughSlots: number[];
  kind: BombKind;
  sliding: { dx: number; dy: number; progress: number } | null;
}

export interface ExplosionSnapshot {
  id: number;
  ownerSlot: number | null;
  tiles: TilePos[];
  remainingTicks: number;
  kind: BombKind;
}

export interface EnemySnapshot {
  id: number;
  type: EnemyType;
  position: Vec2;
  direction: Vec2;
  alive: boolean;
  hitsTaken: number;
  trailTiles: TilePos[];
}

export interface PowerUpSnapshot {
  id: number;
  type: PowerUpType;
  tile: TilePos;
}

export interface MonsterRespawnSnapshot {
  type: EnemyType;
  tile: TilePos;
  remainingTicks: number;
}

export interface DeathmatchSnapshotState {
  tick: number;
  status: DeathmatchStatus | "waiting-ready";
  readySlots: number[];
  timeRemainingTicks: number;
  players: PlayerSnapshot[];
  softBlocks: Record<string, SoftBlockKind>;
  bombs: BombSnapshot[];
  explosions: ExplosionSnapshot[];
  enemies: EnemySnapshot[];
  monsterRespawns: MonsterRespawnSnapshot[];
  powerups: PowerUpSnapshot[];
  result: DeathmatchResult | null;
}

export type RoomEvent = DeathmatchEvent | { type: "room-reset"; tick: number };

export interface DeathmatchRulesSnapshot {
  tickRate: number;
  timeLimitSeconds: number;
  playerRespawnTicks: number;
  playerSpawnProtectionTicks: number;
  monsterRespawnTicks: number;
}

export interface PerfReport {
  fpsAvg: number;
  fpsLow1: number;
  frameMsAvg: number;
  frames: number;
  drawCalls: number;
  triangles: number;
  heapMb: number | null;
  userAgent: string;
}

export type ClientMessage =
  | { type: "hello"; protocolVersion: number; name: string; room?: string; reconnectToken?: string }
  | { type: "input"; seq: number; moveX: number; moveY: number; placeBomb: boolean; sprint: boolean; yaw: number }
  | { type: "ping"; clientTime: number }
  | { type: "ready" }
  | { type: "perf-report"; report: PerfReport };

export type ServerMessage =
  | {
      type: "welcome";
      protocolVersion: number;
      playerSlot: number;
      room: string;
      roster: RosterEntry[];
      mapId: string;
      mapVersion: string;
      rules: DeathmatchRulesSnapshot;
      state: DeathmatchSnapshotState;
      reconnectToken: string;
    }
  | { type: "reject"; reason: string }
  | { type: "queued"; position: number }
  | { type: "player-joined"; player: RosterEntry }
  | { type: "player-left"; slot: number }
  | { type: "snapshot"; state: DeathmatchSnapshotState; events: RoomEvent[] }
  | { type: "pong"; clientTime: number; serverTime: number };
