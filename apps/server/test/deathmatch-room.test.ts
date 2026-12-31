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
});
