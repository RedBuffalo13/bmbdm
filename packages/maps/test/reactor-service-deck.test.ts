import { describe, expect, it } from "vitest";
import { CLASSIC_RULESET, GameSimulation } from "@bmbdm/game-core";
import { REACTOR_SERVICE_DECK_V0, validateMapDefinition } from "../src/index.js";

describe("REACTOR_SERVICE_DECK_V0", () => {
  it("passes structural validation", () => {
    expect(validateMapDefinition(REACTOR_SERVICE_DECK_V0)).toEqual([]);
  });

  it("is the intended enlarged service deck", () => {
    expect(REACTOR_SERVICE_DECK_V0.layout).toHaveLength(22);
    expect(REACTOR_SERVICE_DECK_V0.layout[0]).toHaveLength(26);
    expect(REACTOR_SERVICE_DECK_V0.enemySpawns).toHaveLength(8);
    expect(REACTOR_SERVICE_DECK_V0.hiddenPowerups).toHaveLength(6);
    const types = REACTOR_SERVICE_DECK_V0.enemySpawns.map((spawn) => spawn.type).sort();
    expect(types).toEqual([
      "broodmass",
      "crawler",
      "crawler",
      "crawler",
      "shambler",
      "shambler",
      "shambler",
      "shambler",
    ]);
  });

  it("allows the player to escape the first bomb into the opened service lane", () => {
    const sim = new GameSimulation(REACTOR_SERVICE_DECK_V0);
    sim.state.enemies = [];
    sim.step({ moveX: 0, moveY: 0, placeBomb: true, sprint: false });
    for (let index = 0; index < 8; index += 1) {
      sim.step({ moveX: 1, moveY: 0, placeBomb: false, sprint: false });
    }
    for (let index = 0; index < 10; index += 1) {
      sim.step({ moveX: 0, moveY: 1, placeBomb: false, sprint: false });
    }
    for (let index = 0; index < CLASSIC_RULESET.bombFuseTicks; index += 1) {
      sim.step({ moveX: 0, moveY: 0, placeBomb: false, sprint: false });
    }

    expect(sim.state.player.position.x).toBeGreaterThan(2.1);
    expect(sim.state.player.position.y).toBeGreaterThan(2.2);
    expect(sim.state.player.alive).toBe(true);
    expect(sim.state.softBlocks["1,2"]).toBeUndefined();
  });
});
