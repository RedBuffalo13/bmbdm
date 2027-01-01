import { describe, expect, it } from "vitest";
import { DeathmatchSimulation } from "@bmbdm/game-core";
import {
  REACTOR_DEATHMATCH_ARENA_V0,
  validateDeathmatchArenaDefinition,
} from "../src/index.js";

describe("REACTOR_DEATHMATCH_ARENA_V0", () => {
  it("passes Deathmatch structural validation", () => {
    expect(validateDeathmatchArenaDefinition(REACTOR_DEATHMATCH_ARENA_V0)).toEqual([]);
  });

  it("is four times the area of the 13x11 solo service deck", () => {
    expect(REACTOR_DEATHMATCH_ARENA_V0.layout).toHaveLength(22);
    expect(REACTOR_DEATHMATCH_ARENA_V0.layout[0]).toHaveLength(26);
    expect(26 * 22).toBe(4 * 13 * 11);
  });

  it("has four symmetric spawn markers", () => {
    expect(REACTOR_DEATHMATCH_ARENA_V0.playerSpawns).toEqual([
      { x: 1, y: 1 },
      { x: 24, y: 1 },
      { x: 1, y: 20 },
      { x: 24, y: 20 },
    ]);
    for (const [slot, spawn] of REACTOR_DEATHMATCH_ARENA_V0.playerSpawns.entries()) {
      expect(REACTOR_DEATHMATCH_ARENA_V0.layout[spawn.y]?.[spawn.x]).toBe(String(slot + 1));
    }
  });

  it("contains recurring monster hazards and symmetric powerup distribution", () => {
    expect(REACTOR_DEATHMATCH_ARENA_V0.monsterSpawns).toHaveLength(9);
    expect(REACTOR_DEATHMATCH_ARENA_V0.hiddenPowerups).toHaveLength(16);
    const counts = new Map<string, number>();
    for (const powerup of REACTOR_DEATHMATCH_ARENA_V0.hiddenPowerups) {
      counts.set(powerup.type, (counts.get(powerup.type) ?? 0) + 1);
    }
    expect(counts.get("speed")).toBe(4);
    expect(counts.get("bomb-capacity")).toBe(4);
    expect(counts.get("blast-range")).toBe(4);
    const monsterCounts = new Map<string, number>();
    for (const monster of REACTOR_DEATHMATCH_ARENA_V0.monsterSpawns) {
      monsterCounts.set(monster.type, (monsterCounts.get(monster.type) ?? 0) + 1);
    }
    expect(monsterCounts.get("shambler")).toBe(4);
    expect(monsterCounts.get("crawler")).toBe(4);
    expect(monsterCounts.get("broodmass")).toBe(1);
  });

  it("starts a four-player simulation at distinct spawn positions", () => {
    const sim = new DeathmatchSimulation(REACTOR_DEATHMATCH_ARENA_V0);
    for (let slot = 0; slot < 4; slot += 1) sim.addPlayer(slot);
    const positions = sim.state.players.map((player) => `${player.position.x},${player.position.y}`);
    expect(new Set(positions).size).toBe(4);
    expect(sim.state.enemies).toHaveLength(9);
  });
});
