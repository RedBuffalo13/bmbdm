import { describe, expect, it } from "vitest";
import { DEATHMATCH_RULESET } from "@bmbdm/game-core";
import { DeathmatchRoom } from "../src/deathmatch-room.js";

const IDLE = { moveX: 0, moveY: 0, placeBomb: false, sprint: false };

describe("DeathmatchRoom", () => {
  it("assigns up to four slots, sanitizes names and reuses a freed slot", () => {
    const room = new DeathmatchRoom();
    const first = room.addPlayer("  Alpha\nOne  ");
    const second = room.addPlayer("");
    const third = room.addPlayer("Gamma");
    const fourth = room.addPlayer("Delta");

    expect(first).toMatchObject({ slot: 0, name: "Alpha One", accent: "cyan" });
    expect(second).toMatchObject({ slot: 1, name: "Player 2", accent: "orange" });
    expect(third).toMatchObject({ slot: 2, accent: "violet" });
    expect(fourth).toMatchObject({ slot: 3, accent: "lime" });
    expect(room.addPlayer("Overflow")).toBeNull();

    expect(room.removePlayer(1)).toBe(true);
    expect(room.addPlayer("Replacement")).toMatchObject({ slot: 1, name: "Replacement" });
  });

  it("tracks the newest input sequence and ignores stale input", () => {
    const room = new DeathmatchRoom();
    room.addPlayer("Alpha");

    expect(room.setInput(0, 10, { moveX: 1, moveY: 0, placeBomb: false, sprint: false }, 0.5)).toBe(true);
    expect(room.setInput(0, 9, { moveX: -1, moveY: 0, placeBomb: false, sprint: false }, 0.5)).toBe(false);
    expect(room.snapshot().players[0]?.lastInputSeq).toBe(10);
    expect(room.snapshot().players[0]?.yaw).toBe(0.5);
  });

  it("keeps hidden powerups out of network snapshots until revealed", () => {
    const room = new DeathmatchRoom();
    room.addPlayer("Alpha");
    const snapshot = room.snapshot();

    expect(snapshot.powerups).toEqual([]);
    expect(Object.keys(snapshot.softBlocks).length).toBeGreaterThan(0);
  });

  it("consumes a place-bomb input as a single action", () => {
    const room = new DeathmatchRoom(undefined, {
      ...DEATHMATCH_RULESET,
      initialBombCapacity: 2,
    });
    room.addPlayer("Alpha");
    room.setInput(0, 1, { moveX: 1, moveY: 0, placeBomb: true, sprint: false }, 0);

    const events = [];
    for (let index = 0; index < 20; index += 1) events.push(...room.step());

    expect(events.filter((event) => event.type === "bomb-placed")).toHaveLength(1);
  });

  it("stops movement input after the input timeout", () => {
    const room = new DeathmatchRoom();
    room.addPlayer("Alpha");
    room.setInput(0, 1, { moveX: 1, moveY: 0, placeBomb: false, sprint: false }, 0);

    for (let index = 0; index < 15; index += 1) room.step();
    const xAtTimeout = room.snapshot().players[0]?.position.x;
    for (let index = 0; index < 10; index += 1) room.step();

    expect(room.snapshot().players[0]?.position.x).toBe(xAtTimeout);
  });

  it("finishes and resets a round while preserving roster slots", () => {
    const room = new DeathmatchRoom(
      undefined,
      { ...DEATHMATCH_RULESET, timeLimitSeconds: 0 },
      2,
    );
    room.addPlayer("Alpha");
    room.addPlayer("Beta");

    const firstEvents = room.step();
    expect(firstEvents.some((event) => event.type === "round-finished")).toBe(true);
    room.step();
    const resetEvents = room.step();

    expect(resetEvents.some((event) => event.type === "room-reset")).toBe(true);
    expect(room.snapshot().status).toBe("running");
    expect(room.snapshot().players.map((player) => player.slot)).toEqual([0, 1]);
    expect(room.roster().map((player) => player.name)).toEqual(["Alpha", "Beta"]);
  });

  it("resets to an empty room when the last player leaves", () => {
    const room = new DeathmatchRoom();
    room.addPlayer("Alpha");
    room.setInput(0, 1, { ...IDLE, moveX: 1 }, 0);
    room.step();
    expect(room.snapshot().players).toHaveLength(1);

    room.removePlayer(0);
    expect(room.snapshot().players).toEqual([]);
    expect(room.playerCount()).toBe(0);
  });
  it("logs round statistics when the round finishes", () => {
    const lines: string[] = [];
    const room = new DeathmatchRoom(undefined, {
      ...DEATHMATCH_RULESET,
      timeLimitSeconds: 1,
    }, 30, (line) => lines.push(line));
    room.setLabel("TEST");
    room.addPlayer("Alpha");
    room.addPlayer("Beta");
    room.setInput(0, 1, { moveX: 0, moveY: 0, placeBomb: true, sprint: false }, 0);

    let sawFinish = false;
    for (let index = 0; index < 200 && !sawFinish; index += 1) {
      sawFinish = room.step().some((event) => event.type === "round-finished");
    }

    expect(sawFinish).toBe(true);
    const line = lines.find((entry) => entry.startsWith("[round] TEST"));
    expect(line).toBeDefined();
    expect(line).toMatch(/duration=\d+s players=2 frags=\d+,\d+/);
    expect(line).toMatch(/deathsBlast=\d+ deathsMonster=\d+ deathsSelf=\d+/);
    expect(line).toMatch(/powerups=\d+ bombs=\d+ peakPlayers=2/);
  });

  it("holds a disconnected slot for reconnect and rotates the token", () => {
    const room = new DeathmatchRoom();
    room.addPlayer("Alpha");
    const token = room.playerToken(0);
    expect(token).toBeTruthy();

    expect(room.markDisconnected(0)).toBe(true);
    expect(room.snapshot().players[0]?.connected).toBe(false);
    expect(room.disconnectedSlotForToken(token!)).toBe(0);

    const rotated = room.reconnect(0);
    expect(rotated).toBeTruthy();
    expect(rotated).not.toBe(token);
    expect(room.snapshot().players[0]?.connected).toBe(true);
    expect(room.disconnectedSlotForToken(token!)).toBeNull();
  });

  it("expires the slot after the reconnect grace elapses", () => {
    const room = new DeathmatchRoom();
    room.addPlayer("Alpha");
    const token = room.playerToken(0);
    room.markDisconnected(0);

    for (let index = 0; index < 1810; index += 1) room.step();

    expect(room.drainExpiredSlots()).toEqual([0]);
    expect(room.playerCount()).toBe(0);
    expect(room.disconnectedSlotForToken(token!)).toBeNull();
  });

  it("restarts the round early only when every connected player is ready", () => {
    const lines: string[] = [];
    const room = new DeathmatchRoom(undefined, {
      ...DEATHMATCH_RULESET,
      timeLimitSeconds: 1,
    }, 900, (line) => lines.push(line));
    room.addPlayer("Alpha");
    room.addPlayer("Beta");

    let sawFinish = false;
    for (let index = 0; index < 200 && !sawFinish; index += 1) {
      sawFinish = room.step().some((event) => event.type === "round-finished");
    }
    expect(sawFinish).toBe(true);
    expect(room.snapshot().status).toBe("waiting-ready");

    // One ready of two — no restart.
    room.markReady(0);
    for (let index = 0; index < 30; index += 1) room.step();
    expect(room.snapshot().status).toBe("waiting-ready");
    expect(room.snapshot().readySlots).toEqual([0]);

    // Both ready — restart on the next step.
    room.markReady(1);
    const events = room.step();
    expect(events.some((event) => event.type === "room-reset")).toBe(true);
    expect(room.snapshot().status).toBe("running");
    expect(room.snapshot().readySlots).toEqual([]);
  });

  it("restarts after the ready timeout without any ready input", () => {
    const room = new DeathmatchRoom(undefined, {
      ...DEATHMATCH_RULESET,
      timeLimitSeconds: 1,
    }, 60);
    room.addPlayer("Alpha");

    let sawFinish = false;
    for (let index = 0; index < 200 && !sawFinish; index += 1) {
      sawFinish = room.step().some((event) => event.type === "round-finished");
    }
    expect(sawFinish).toBe(true);

    let sawReset = false;
    for (let index = 0; index < 90 && !sawReset; index += 1) {
      sawReset = room.step().some((event) => event.type === "room-reset");
    }
    expect(sawReset).toBe(true);
  });

});
