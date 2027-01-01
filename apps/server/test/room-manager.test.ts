import { describe, expect, it } from "vitest";
import { MAX_ROOM_PLAYERS } from "@bmbdm/net-protocol";
import { normalizeRoomCode, RoomManager } from "../src/room-manager.js";

function joinedNames(manager: RoomManager, count: number, prefix: string, code?: string) {
  const outcomes = [];
  for (let i = 0; i < count; i++) {
    outcomes.push(manager.tryJoin(`${prefix}${i}`, code));
  }
  return outcomes;
}

describe("normalizeRoomCode", () => {
  it("uppercases, strips non-alphanumerics and caps length", () => {
    expect(normalizeRoomCode("cats42")).toBe("CATS42");
    expect(normalizeRoomCode("  ab- cd!")).toBe("ABCD");
    expect(normalizeRoomCode("x".repeat(30))).toHaveLength(12);
    expect(normalizeRoomCode("")).toBe("");
    expect(normalizeRoomCode(undefined)).toBe("");
  });
});

describe("RoomManager auto-matchmaking", () => {
  it("fills the same room up to capacity before spilling into a new one", () => {
    const manager = new RoomManager(4);
    const first = joinedNames(manager, MAX_ROOM_PLAYERS, "p");
    expect(first.every((o) => o.outcome === "joined")).toBe(true);
    const codes = new Set(
      first.map((o) => (o.outcome === "joined" ? o.handle.code : "?")),
    );
    expect(codes.size).toBe(1);
    expect(manager.roomCount()).toBe(1);

    const fifth = manager.tryJoin("overflow");
    expect(fifth.outcome).toBe("joined");
    if (fifth.outcome === "joined") {
      expect(codes.has(fifth.handle.code)).toBe(false);
    }
    expect(manager.roomCount()).toBe(2);
  });

  it("prefers the fullest non-full room", () => {
    const manager = new RoomManager(8);
    joinedNames(manager, MAX_ROOM_PLAYERS, "a"); // room1 full
    joinedNames(manager, 1, "b"); // room2 has 1
    const joiner = manager.tryJoin("c0");
    expect(joiner.outcome).toBe("joined");
    if (joiner.outcome === "joined") {
      expect(joiner.handle.room.playerCount()).toBe(2);
    }
  });

  it("queues when at capacity and every room is full", () => {
    const manager = new RoomManager(1);
    joinedNames(manager, MAX_ROOM_PLAYERS, "p");
    expect(manager.roomCount()).toBe(1);
    const queued = manager.tryJoin("late");
    expect(queued.outcome).toBe("queued");
    if (queued.outcome === "queued") expect(queued.position).toBe(1);
    expect(manager.queueLength()).toBe(1);
  });

  it("admits the first queued player when a slot frees", () => {
    const manager = new RoomManager(1);
    const initial = joinedNames(manager, MAX_ROOM_PLAYERS, "p");
    const roomCode = initial[0]!.outcome === "joined" ? initial[0]!.handle.code : "";
    manager.tryJoin("late1");
    manager.tryJoin("late2");
    expect(manager.queueLength()).toBe(2);

    const admissions = manager.leave(roomCode, 0);
    expect(admissions).toHaveLength(1);
    expect(admissions[0]!.entry.name).toBe("late1");
    expect(manager.queueLength()).toBe(1);
    expect(manager.queuePosition(2)).toBe(1);
  });

  it("destroys empty rooms and frees capacity", () => {
    const manager = new RoomManager(1);
    const initial = joinedNames(manager, MAX_ROOM_PLAYERS, "p");
    const code = initial[0]!.outcome === "joined" ? initial[0]!.handle.code : "";
    for (let slot = MAX_ROOM_PLAYERS - 1; slot >= 1; slot--) manager.leave(code, slot);
    expect(manager.roomCount()).toBe(1);
    manager.leave(code, 0);
    expect(manager.roomCount()).toBe(0);
  });
});

describe("RoomManager coded rooms", () => {
  it("creates a room on first use of a code and reuses it after", () => {
    const manager = new RoomManager(4);
    const first = manager.tryJoin("host", "cats42");
    expect(first.outcome).toBe("joined");
    if (first.outcome !== "joined") return;
    expect(first.handle.code).toBe("CATS42");

    const friend = manager.tryJoin("friend", "CATS42");
    expect(friend.outcome).toBe("joined");
    if (friend.outcome === "joined") {
      expect(friend.handle.code).toBe("CATS42");
      expect(friend.handle.room.playerCount()).toBe(2);
    }
  });

  it("coded players never land in auto rooms", () => {
    const manager = new RoomManager(4);
    manager.tryJoin("auto0");
    const coded = manager.tryJoin("coded0", "team");
    expect(coded.outcome).toBe("joined");
    if (coded.outcome === "joined") {
      expect(coded.handle.room.playerCount()).toBe(1);
    }
    expect(manager.roomCount()).toBe(2);
  });

  it("auto-matchmaking never fills coded rooms", () => {
    const manager = new RoomManager(4);
    manager.tryJoin("host", "team");
    const auto = manager.tryJoin("stranger");
    expect(auto.outcome).toBe("joined");
    if (auto.outcome === "joined") {
      expect(auto.handle.code).not.toBe("TEAM");
    }
    // the coded room keeps its slots for friends
    const friend = manager.tryJoin("friend", "team");
    expect(friend.outcome).toBe("joined");
    if (friend.outcome === "joined") expect(friend.handle.code).toBe("TEAM");
  });

  it("queues for a full coded room and admits on that room's slot", () => {
    const manager = new RoomManager(4);
    joinedNames(manager, MAX_ROOM_PLAYERS, "p", "cats");
    const late = manager.tryJoin("late", "cats");
    expect(late.outcome).toBe("queued");
    if (late.outcome !== "queued") return;

    // a slot frees in a DIFFERENT room - the coded player must keep waiting
    joinedNames(manager, 1, "auto");
    const autoCode = manager.allRooms().next().value;
    void autoCode;
    const otherRoomJoin = manager.tryJoin("other");
    expect(otherRoomJoin.outcome).toBe("joined");

    const admissions = manager.leave("CATS", 0);
    expect(admissions).toHaveLength(1);
    expect(admissions[0]!.entry.name).toBe("late");
    expect(admissions[0]!.handle.code).toBe("CATS");
  });

  it("rejects a room code that normalizes to nothing meaningful", () => {
    const manager = new RoomManager(4);
    const outcome = manager.tryJoin("x", "!!!");
    expect(outcome.outcome).toBe("invalid-code");
  });

  it("cancelQueued removes the entry", () => {
    const manager = new RoomManager(1);
    joinedNames(manager, MAX_ROOM_PLAYERS, "p");
    const late = manager.tryJoin("late");
    expect(late.outcome).toBe("queued");
    if (late.outcome !== "queued") return;
    expect(manager.cancelQueued(late.entry.id)).toBe(true);
    expect(manager.queueLength()).toBe(0);
    expect(manager.cancelQueued(late.entry.id)).toBe(false);
  });
});

describe("RoomManager capacity edge cases", () => {
  it("admits multiple queued players as capacity allows, in order", () => {
    const manager = new RoomManager(2);
    joinedNames(manager, MAX_ROOM_PLAYERS, "a"); // room1 full
    joinedNames(manager, MAX_ROOM_PLAYERS, "b"); // room2 full
    manager.tryJoin("q1");
    manager.tryJoin("q2");
    manager.tryJoin("q3");
    expect(manager.queueLength()).toBe(3);

    // one player leaves room1 -> q1 admitted
    const rooms = [...manager.allRooms()];
    const admissions1 = manager.leave(rooms[0]!.code, 0);
    expect(admissions1).toHaveLength(1);
    expect(admissions1[0]!.entry.name).toBe("q1");

    // room1 full again; two more slots free across rooms -> q2 and q3 admitted
    const admissionsA = manager.leave(rooms[0]!.code, 1);
    const admissionsB = manager.leave(rooms[1]!.code, 0);
    const names = [...admissionsA, ...admissionsB].map((a) => a.entry.name);
    expect(names).toContain("q2");
    expect(names).toContain("q3");
    expect(manager.queueLength()).toBe(0);
  });
  it("locates a disconnected slot by reconnect token across rooms", () => {
    const manager = new RoomManager(2);
    const joined = manager.tryJoin("Alpha", null);
    if (joined.outcome !== "joined") throw new Error("expected join");
    const { handle, player } = joined;
    const token = handle.room.playerToken(player.slot)!;
    handle.room.markDisconnected(player.slot);

    const found = manager.findReconnectSlot(token);
    expect(found?.handle.code).toBe(handle.code);
    expect(found?.slot).toBe(player.slot);
    expect(manager.findReconnectSlot("wrong-token")).toBeNull();
  });

  it("reaps rooms whose last held slot expired and drains the queue", () => {
    const manager = new RoomManager(1);
    const players = [];
    for (let index = 0; index < 4; index += 1) {
      const joined = manager.tryJoin(`P${index}`, null);
      if (joined.outcome !== "joined") throw new Error("expected join");
      players.push(joined);
    }
    const queued = manager.tryJoin("Waiting", null);
    expect(queued.outcome).toBe("queued");

    const handle = players[0]!.handle;
    for (const joined of players) handle.room.markDisconnected(joined.player.slot);
    for (let index = 0; index < 1810; index += 1) handle.room.step();
    expect(handle.room.playerCount()).toBe(0);

    const admissions = manager.reapEmptyRooms();
    expect(admissions).toHaveLength(1);
    expect(admissions[0]?.entry.name).toBe("Waiting");
    // the drained admission immediately recreates a room for the waiting player
    expect(manager.roomCount()).toBe(1);
    expect(admissions[0]?.handle.room.playerCount()).toBe(1);
  });

});
