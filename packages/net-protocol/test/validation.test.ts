import { describe, expect, it } from "vitest";
import {
  MAX_PLAYER_NAME_LENGTH,
  clampInputAxis,
  parseClientMessage,
  parseServerMessage,
  sanitizePlayerName,
} from "../src/index.js";

function validSnapshotState(): Record<string, unknown> {
  return {
    tick: 3,
    status: "running",
    readySlots: [],
    timeRemainingTicks: 7200,
    players: [
      {
        slot: 0,
        position: { x: 1.5, y: 1.5 },
        alive: true,
        connected: true,
        respawnTicksRemaining: 0,
        spawnProtectionTicks: 60,
        bombCapacity: 1,
        blastRange: 2,
        speedTilesPerSecond: 3.4,
        bombKick: false,
        frags: 0,
        deaths: 0,
        lastInputSeq: 4,
        yaw: -1.57,
      },
    ],
    softBlocks: { "3,1": "cargo", "3,2": "organic" },
    bombs: [
      {
        id: 1,
        ownerSlot: 0,
        tile: { x: 1, y: 1 },
        remainingTicks: 70,
        range: 2,
        passThroughSlots: [0],
        kind: "plasma",
        sliding: null,
      },
      {
        id: 2,
        ownerSlot: null,
        tile: { x: 3, y: 3 },
        remainingTicks: 40,
        range: 2,
        passThroughSlots: [],
        kind: "slime",
        sliding: null,
      },
    ],
    explosions: [
      {
        id: 1,
        ownerSlot: 0,
        tiles: [{ x: 1, y: 1 }],
        remainingTicks: 10,
        kind: "plasma",
      },
    ],
    enemies: [
      {
        id: 1,
        type: "shambler",
        position: { x: 4.5, y: 5.5 },
        direction: { x: 1, y: 0 },
        alive: true,
        hitsTaken: 0,
        trailTiles: [],
      },
      {
        id: 2,
        type: "broodmass",
        position: { x: 6.5, y: 5.5 },
        direction: { x: -1, y: 0 },
        alive: true,
        hitsTaken: 2,
        trailTiles: [],
      },
      {
        id: 3,
        type: "crawler",
        position: { x: 2.5, y: 3.5 },
        direction: { x: 0, y: 1 },
        alive: true,
        hitsTaken: 0,
        trailTiles: [{ x: 2, y: 2 }, { x: 1, y: 2 }],
      },
    ],
    monsterRespawns: [{ type: "crawler", tile: { x: 12, y: 6 }, remainingTicks: 20 }],
    powerups: [{ id: 1, type: "speed", tile: { x: 4, y: 1 } }],
    result: null,
  };
}

describe("net-protocol validation", () => {
  it("parses a valid input message", () => {
    expect(parseClientMessage('{"type":"input","seq":7,"moveX":1,"moveY":-0.5,"placeBomb":true,"sprint":true,"yaw":0.25}')).toEqual({
      type: "input",
      seq: 7,
      moveX: 1,
      moveY: -0.5,
      placeBomb: true,
      sprint: true,
      yaw: 0.25,
    });
  });

  it("rejects malformed, unknown and non-finite input messages", () => {
    expect(parseClientMessage("not json")).toBeNull();
    expect(parseClientMessage('{"type":"cheat","position":[0,0]}')).toBeNull();
    expect(parseClientMessage('{"type":"input","seq":1,"moveX":null,"moveY":0,"placeBomb":false}')).toBeNull();
    expect(parseClientMessage('{"type":"input","seq":-1,"moveX":0,"moveY":0,"placeBomb":false}')).toBeNull();
    expect(parseClientMessage('{"type":"input","seq":1,"moveX":0,"moveY":0,"placeBomb":false,"yaw":0}')).toBeNull();
  });

  it("sanitizes control characters, whitespace and length in player names", () => {
    expect(sanitizePlayerName("  Reactor\nRunner  ", "Player")).toBe("Reactor Runner");
    expect(sanitizePlayerName("\u0000\u0007", "Player")).toBe("Player");
    expect([...sanitizePlayerName("A".repeat(80), "Player")]).toHaveLength(MAX_PLAYER_NAME_LENGTH);
  });

  it("parses a valid server snapshot message", () => {
    const raw = JSON.stringify({
      type: "snapshot",
      state: validSnapshotState(),
      events: [
        { type: "bomb-placed", bombId: 1, ownerSlot: 0, tile: { x: 1, y: 1 } },
        { type: "room-reset", tick: 0 },
      ],
    });

    const parsed = parseServerMessage(raw);
    expect(parsed).toMatchObject({ type: "snapshot" });
    if (parsed?.type !== "snapshot") throw new Error("expected snapshot");
    expect(parsed.state.players[0]?.slot).toBe(0);
    expect(parsed.events).toHaveLength(2);
  });

  it("rejects structurally invalid server snapshots", () => {
    const state = validSnapshotState();
    (state.players as Record<string, unknown>[])[0]!.alive = "yes";
    expect(parseServerMessage(JSON.stringify({ type: "snapshot", state, events: [] }))).toBeNull();
    expect(parseServerMessage(JSON.stringify({ type: "snapshot", state: validSnapshotState(), events: [{ type: "cheat" }] }))).toBeNull();
  });

  it("clamps network input axes", () => {
    expect(clampInputAxis(4)).toBe(1);
    expect(clampInputAxis(-4)).toBe(-1);
    expect(clampInputAxis(0.25)).toBe(0.25);
    expect(clampInputAxis(Number.NaN)).toBe(0);
  });
});

describe("net-protocol v3 monster hazard surface", () => {
  it("accepts monster-hit and slime-bomb-dropped room events", () => {
    const raw = JSON.stringify({
      type: "snapshot",
      state: validSnapshotState(),
      events: [
        { type: "monster-hit", enemyId: 2, enemyType: "broodmass", hitsTaken: 2, killerSlot: 0 },
        { type: "slime-bomb-dropped", bombId: 9, enemyId: 2, tile: { x: 5, y: 5 } },
        { type: "explosion-started", explosionId: 3, bombId: 9, ownerSlot: null, tiles: [{ x: 5, y: 5 }] },
      ],
    });
    expect(parseServerMessage(raw)).toMatchObject({ type: "snapshot" });
  });

  it("rejects snapshots missing the v3 enemy and bomb fields", () => {
    const state = validSnapshotState() as unknown as Record<string, unknown>;
    const enemies = state.enemies as Record<string, unknown>[];
    delete enemies[0]?.hitsTaken;
    const raw = JSON.stringify({ type: "snapshot", state, events: [] });
    expect(parseServerMessage(raw)).toBeNull();

    const state2 = validSnapshotState() as unknown as Record<string, unknown>;
    const bombs = state2.bombs as Record<string, unknown>[];
    delete bombs[0]?.kind;
    expect(parseServerMessage(JSON.stringify({ type: "snapshot", state: state2, events: [] }))).toBeNull();
  });

  it("rejects unknown enemy types even in v3", () => {
    const state = validSnapshotState() as unknown as Record<string, unknown>;
    const enemies = state.enemies as Record<string, unknown>[];
    if (enemies[0]) enemies[0].type = "dragon";
    expect(parseServerMessage(JSON.stringify({ type: "snapshot", state, events: [] }))).toBeNull();
  });
});
