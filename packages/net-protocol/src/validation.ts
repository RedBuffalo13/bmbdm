import {
  MAX_CLIENT_MESSAGE_BYTES,
  MAX_PLAYER_NAME_LENGTH,
  MAX_ROOM_CODE_LENGTH,
  MAX_SERVER_MESSAGE_BYTES,
  PLAYER_ACCENTS,
  type ClientMessage,
  type DeathmatchRulesSnapshot,
  type DeathmatchSnapshotState,
  type RoomEvent,
  type RosterEntry,
  type ServerMessage,
} from "./types.js";

const SUIT_ACCENTS = new Set(PLAYER_ACCENTS);
const ENEMY_TYPES = new Set(["shambler", "crawler", "broodmass"]);
const BOMB_KINDS = new Set(["plasma", "slime"]);
const POWERUP_TYPES = new Set(["bomb-capacity", "blast-range", "speed", "bomb-kick"]);
const SOFT_BLOCK_KINDS = new Set(["cargo", "organic"]);
const DEATHMATCH_STATUSES = new Set(["running", "finished", "waiting-ready"]);
const MAX_ARRAY_ITEMS = 256;
const MAX_EXPLOSION_TILES = 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function safeInteger(value: unknown): value is number {
  return Number.isSafeInteger(value);
}

function nonNegativeInteger(value: unknown): value is number {
  return safeInteger(value) && value >= 0;
}

function booleanValue(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function stringValue(value: unknown, maxLength = 256): value is string {
  return typeof value === "string" && value.length <= maxLength;
}

function vec2(value: unknown): value is { x: number; y: number } {
  return isRecord(value) && finiteNumber(value.x) && finiteNumber(value.y);
}

function tilePos(value: unknown): value is { x: number; y: number } {
  return (
    isRecord(value) &&
    safeInteger(value.x) &&
    safeInteger(value.y) &&
    value.x >= 0 &&
    value.y >= 0 &&
    value.x < 512 &&
    value.y < 512
  );
}

function integerArray(value: unknown, maxLength = MAX_ARRAY_ITEMS): value is number[] {
  return Array.isArray(value) && value.length <= maxLength && value.every(safeInteger);
}

function tileArray(value: unknown, maxLength = MAX_ARRAY_ITEMS): value is { x: number; y: number }[] {
  return Array.isArray(value) && value.length <= maxLength && value.every(tilePos);
}

function oneOf<T extends string>(value: unknown, allowed: ReadonlySet<T>): value is T {
  return typeof value === "string" && allowed.has(value as T);
}

function softBlocks(value: unknown): value is DeathmatchSnapshotState["softBlocks"] {
  if (!isRecord(value)) return false;
  const entries = Object.entries(value);
  if (entries.length > 1024) return false;
  return entries.every(
    ([key, kind]) =>
      /^\d{1,3},\d{1,3}$/.test(key) &&
      oneOf(kind, SOFT_BLOCK_KINDS),
  );
}

function deathmatchResult(value: unknown): value is DeathmatchSnapshotState["result"] {
  if (value === null) return true;
  return (
    isRecord(value) &&
    integerArray(value.winnerSlots, 4) &&
    value.winnerSlots.every((slot) => slot >= 0 && slot < 4) &&
    nonNegativeInteger(value.highestFrags) &&
    booleanValue(value.draw)
  );
}

function rosterEntry(value: unknown): value is RosterEntry {
  return (
    isRecord(value) &&
    safeInteger(value.slot) &&
    value.slot >= 0 &&
    value.slot < 4 &&
    stringValue(value.name, MAX_PLAYER_NAME_LENGTH) &&
    oneOf(value.accent, SUIT_ACCENTS)
  );
}

function roster(value: unknown): value is RosterEntry[] {
  return Array.isArray(value) && value.length <= 4 && value.every(rosterEntry);
}

function rulesSnapshot(value: unknown): value is DeathmatchRulesSnapshot {
  return (
    isRecord(value) &&
    nonNegativeInteger(value.tickRate) &&
    nonNegativeInteger(value.timeLimitSeconds) &&
    nonNegativeInteger(value.playerRespawnTicks) &&
    nonNegativeInteger(value.playerSpawnProtectionTicks) &&
    nonNegativeInteger(value.monsterRespawnTicks)
  );
}

function playerSnapshot(value: unknown): value is DeathmatchSnapshotState["players"][number] {
  return (
    isRecord(value) &&
    safeInteger(value.slot) &&
    value.slot >= 0 &&
    value.slot < 4 &&
    vec2(value.position) &&
    booleanValue(value.alive) &&
    booleanValue(value.connected) &&
    nonNegativeInteger(value.respawnTicksRemaining) &&
    nonNegativeInteger(value.spawnProtectionTicks) &&
    nonNegativeInteger(value.bombCapacity) &&
    nonNegativeInteger(value.blastRange) &&
    finiteNumber(value.speedTilesPerSecond) &&
    booleanValue(value.bombKick) &&
    nonNegativeInteger(value.frags) &&
    nonNegativeInteger(value.deaths) &&
    nonNegativeInteger(value.lastInputSeq) &&
    finiteNumber(value.yaw)
  );
}

function bombSnapshot(value: unknown): value is DeathmatchSnapshotState["bombs"][number] {
  return (
    isRecord(value) &&
    nonNegativeInteger(value.id) &&
    (safeInteger(value.ownerSlot) || value.ownerSlot === null) &&
    tilePos(value.tile) &&
    nonNegativeInteger(value.remainingTicks) &&
    nonNegativeInteger(value.range) &&
    integerArray(value.passThroughSlots, 4) &&
    oneOf(value.kind, BOMB_KINDS) &&
    (value.sliding === null || slidingState(value.sliding))
  );
}

function slidingState(value: unknown): boolean {
  return (
    isRecord(value) &&
    finiteNumber(value.dx) &&
    finiteNumber(value.dy) &&
    finiteNumber(value.progress)
  );
}

function explosionSnapshot(value: unknown): value is DeathmatchSnapshotState["explosions"][number] {
  return (
    isRecord(value) &&
    nonNegativeInteger(value.id) &&
    (safeInteger(value.ownerSlot) || value.ownerSlot === null) &&
    tileArray(value.tiles, MAX_EXPLOSION_TILES) &&
    nonNegativeInteger(value.remainingTicks) &&
    oneOf(value.kind, BOMB_KINDS)
  );
}

function enemySnapshot(value: unknown): value is DeathmatchSnapshotState["enemies"][number] {
  return (
    isRecord(value) &&
    nonNegativeInteger(value.id) &&
    oneOf(value.type, ENEMY_TYPES) &&
    vec2(value.position) &&
    vec2(value.direction) &&
    booleanValue(value.alive) &&
    nonNegativeInteger(value.hitsTaken) &&
    tileArray(value.trailTiles, 8)
  );
}

function monsterRespawnSnapshot(
  value: unknown,
): value is DeathmatchSnapshotState["monsterRespawns"][number] {
  return (
    isRecord(value) &&
    oneOf(value.type, ENEMY_TYPES) &&
    tilePos(value.tile) &&
    nonNegativeInteger(value.remainingTicks)
  );
}

function powerupSnapshot(value: unknown): value is DeathmatchSnapshotState["powerups"][number] {
  return (
    isRecord(value) &&
    nonNegativeInteger(value.id) &&
    oneOf(value.type, POWERUP_TYPES) &&
    tilePos(value.tile)
  );
}

function snapshotState(value: unknown): value is DeathmatchSnapshotState {
  return (
    isRecord(value) &&
    nonNegativeInteger(value.tick) &&
    oneOf(value.status, DEATHMATCH_STATUSES) &&
    nonNegativeInteger(value.timeRemainingTicks) &&
    integerArray(value.readySlots, 4) &&
    Array.isArray(value.players) &&
    value.players.length <= 4 &&
    value.players.every(playerSnapshot) &&
    softBlocks(value.softBlocks) &&
    Array.isArray(value.bombs) &&
    value.bombs.length <= MAX_ARRAY_ITEMS &&
    value.bombs.every(bombSnapshot) &&
    Array.isArray(value.explosions) &&
    value.explosions.length <= MAX_ARRAY_ITEMS &&
    value.explosions.every(explosionSnapshot) &&
    Array.isArray(value.enemies) &&
    value.enemies.length <= MAX_ARRAY_ITEMS &&
    value.enemies.every(enemySnapshot) &&
    Array.isArray(value.monsterRespawns) &&
    value.monsterRespawns.length <= MAX_ARRAY_ITEMS &&
    value.monsterRespawns.every(monsterRespawnSnapshot) &&
    Array.isArray(value.powerups) &&
    value.powerups.length <= MAX_ARRAY_ITEMS &&
    value.powerups.every(powerupSnapshot) &&
    deathmatchResult(value.result)
  );
}

function roomEvent(value: unknown): value is RoomEvent {
  if (!isRecord(value) || typeof value.type !== "string") return false;
  if (value.type === "bomb-placed") {
    return nonNegativeInteger(value.bombId) && safeInteger(value.ownerSlot) && tilePos(value.tile);
  }
  if (value.type === "explosion-started") {
    return (
      nonNegativeInteger(value.explosionId) &&
      nonNegativeInteger(value.bombId) &&
      (safeInteger(value.ownerSlot) || value.ownerSlot === null) &&
      tileArray(value.tiles, MAX_EXPLOSION_TILES)
    );
  }
  if (value.type === "monster-hit") {
    return (
      nonNegativeInteger(value.enemyId) &&
      oneOf(value.enemyType, ENEMY_TYPES) &&
      nonNegativeInteger(value.hitsTaken) &&
      (value.killerSlot === null || safeInteger(value.killerSlot))
    );
  }
  if (value.type === "slime-bomb-dropped") {
    return nonNegativeInteger(value.bombId) && nonNegativeInteger(value.enemyId) && tilePos(value.tile);
  }
  if (value.type === "soft-block-destroyed") {
    return tilePos(value.tile) && oneOf(value.kind, SOFT_BLOCK_KINDS);
  }
  if (value.type === "powerup-revealed") {
    return (
      nonNegativeInteger(value.powerUpId) &&
      oneOf(value.powerUpType, POWERUP_TYPES) &&
      tilePos(value.tile)
    );
  }
  if (value.type === "powerup-collected") {
    return (
      nonNegativeInteger(value.powerUpId) &&
      oneOf(value.powerUpType, POWERUP_TYPES) &&
      tilePos(value.tile) &&
      safeInteger(value.playerSlot)
    );
  }
  if (value.type === "monster-killed") {
    return (
      nonNegativeInteger(value.enemyId) &&
      oneOf(value.enemyType, ENEMY_TYPES) &&
      (value.killerSlot === null || safeInteger(value.killerSlot))
    );
  }
  if (value.type === "monster-respawned") {
    return nonNegativeInteger(value.enemyId) && oneOf(value.enemyType, ENEMY_TYPES) && tilePos(value.tile);
  }
  if (value.type === "player-killed") {
    return (
      safeInteger(value.playerSlot) &&
      (value.cause === "explosion" || value.cause === "monster") &&
      (value.killerSlot === null || safeInteger(value.killerSlot))
    );
  }
  if (value.type === "frag-awarded") {
    return safeInteger(value.playerSlot) && safeInteger(value.victimSlot) && nonNegativeInteger(value.frags);
  }
  if (value.type === "player-respawned") {
    return safeInteger(value.playerSlot) && tilePos(value.tile);
  }
  if (value.type === "round-finished") {
    return value.result !== null && deathmatchResult(value.result);
  }
  if (value.type === "room-reset") {
    return nonNegativeInteger(value.tick);
  }
  return false;
}

function roomEvents(value: unknown): value is RoomEvent[] {
  return Array.isArray(value) && value.length <= MAX_ARRAY_ITEMS && value.every(roomEvent);
}

export function sanitizePlayerName(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const withoutControls = value.replace(/[\u0000-\u001f\u007f]/g, " ");
  const normalized = withoutControls.replace(/\s+/g, " ").trim();
  if (normalized.length === 0) return fallback;
  return [...normalized].slice(0, MAX_PLAYER_NAME_LENGTH).join("");
}

export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length === 0 || raw.length > MAX_CLIENT_MESSAGE_BYTES) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || typeof value.type !== "string") return null;

  if (value.type === "hello") {
    if (!safeInteger(value.protocolVersion) || typeof value.name !== "string") return null;
    if (value.room !== undefined && typeof value.room !== "string") return null;
    if (typeof value.room === "string" && value.room.length > MAX_ROOM_CODE_LENGTH + 8) return null;
    if (value.reconnectToken !== undefined && typeof value.reconnectToken !== "string") return null;
    if (typeof value.reconnectToken === "string" && value.reconnectToken.length > 128) return null;
    const hello: ClientMessage = {
      type: "hello",
      protocolVersion: value.protocolVersion,
      name: value.name,
    };
    if (typeof value.room === "string" && value.room.length > 0) hello.room = value.room;
    if (typeof value.reconnectToken === "string" && value.reconnectToken.length > 0) {
      hello.reconnectToken = value.reconnectToken;
    }
    return hello;
  }

  if (value.type === "ready") {
    return { type: "ready" };
  }

  if (value.type === "input") {
    if (
      !safeInteger(value.seq) ||
      !finiteNumber(value.moveX) ||
      !finiteNumber(value.moveY) ||
      !finiteNumber(value.yaw) ||
      !booleanValue(value.placeBomb) ||
      !booleanValue(value.sprint) ||
      value.seq < 0
    ) {
      return null;
    }
    return {
      type: "input",
      seq: value.seq,
      moveX: value.moveX,
      moveY: value.moveY,
      placeBomb: value.placeBomb,
      sprint: value.sprint,
      yaw: value.yaw,
    };
  }

  if (value.type === "ping") {
    if (!finiteNumber(value.clientTime)) return null;
    return { type: "ping", clientTime: value.clientTime };
  }

  if (value.type === "perf-report") {
    const report = value.report;
    if (!isRecord(report)) return null;
    if (
      !finiteNumber(report.fpsAvg) ||
      !finiteNumber(report.fpsLow1) ||
      !finiteNumber(report.frameMsAvg) ||
      !safeInteger(report.frames) ||
      !safeInteger(report.drawCalls) ||
      !safeInteger(report.triangles) ||
      !(report.heapMb === null || finiteNumber(report.heapMb)) ||
      typeof report.userAgent !== "string" ||
      report.userAgent.length > 512
    ) {
      return null;
    }
    return {
      type: "perf-report",
      report: {
        fpsAvg: report.fpsAvg,
        fpsLow1: report.fpsLow1,
        frameMsAvg: report.frameMsAvg,
        frames: report.frames,
        drawCalls: report.drawCalls,
        triangles: report.triangles,
        heapMb: report.heapMb,
        userAgent: report.userAgent,
      },
    };
  }

  return null;
}

export function parseServerMessage(raw: string): ServerMessage | null {
  if (raw.length === 0 || raw.length > MAX_SERVER_MESSAGE_BYTES) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || typeof value.type !== "string") return null;

  if (value.type === "welcome") {
    if (
      !safeInteger(value.protocolVersion) ||
      !safeInteger(value.playerSlot) ||
      value.playerSlot < 0 ||
      value.playerSlot >= 4 ||
      !roster(value.roster) ||
      !stringValue(value.mapId, 128) ||
      !stringValue(value.mapVersion, 128) ||
      !rulesSnapshot(value.rules) ||
      !snapshotState(value.state) ||
      !stringValue(value.room, MAX_ROOM_CODE_LENGTH + 8) ||
      !stringValue(value.reconnectToken, 128)
    ) {
      return null;
    }
    return value as ServerMessage;
  }

  if (value.type === "reject") {
    return stringValue(value.reason, 256) ? (value as ServerMessage) : null;
  }
  if (value.type === "queued") {
    return nonNegativeInteger(value.position) ? (value as ServerMessage) : null;
  }
  if (value.type === "player-joined") {
    return rosterEntry(value.player) ? (value as ServerMessage) : null;
  }
  if (value.type === "player-left") {
    return safeInteger(value.slot) && value.slot >= 0 && value.slot < 4 ? (value as ServerMessage) : null;
  }
  if (value.type === "snapshot") {
    return snapshotState(value.state) && roomEvents(value.events) ? (value as ServerMessage) : null;
  }
  if (value.type === "pong") {
    return finiteNumber(value.clientTime) && finiteNumber(value.serverTime) ? (value as ServerMessage) : null;
  }
  return null;
}

export function clampInputAxis(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

export function serializeServerMessage(message: ServerMessage): string {
  return JSON.stringify(message);
}

export function serializeClientMessage(message: ClientMessage): string {
  return JSON.stringify(message);
}
