import { describe, expect, it } from "vitest";
import {
  GameSimulation,
  type GameMapRuntime,
  type PlayerInput,
} from "../src/index.js";

const IDLE: PlayerInput = { moveX: 0, moveY: 0, placeBomb: false, sprint: false };

/**
 * Single-row corridor: everything happens on row 1, perpendicular blast arms
 * die instantly against the walls of rows 0 and 2.
 */
const OPEN_MAP: GameMapRuntime = {
  layout: [
    "###########",
    "#P........#",
    "###########",
  ],
  playerSpawn: { x: 1, y: 1 },
  enemySpawns: [],
  hiddenPowerups: [],
  exitTile: { x: 9, y: 1 },
  pressureSpawns: [],
  randomSeed: 42,
};

function key(x: number, y: number): string {
  return `${x},${y}`;
}

function injectBomb(
  sim: GameSimulation,
  tile: { x: number; y: number },
  kind: "plasma" | "slime",
  range = 2,
): void {
  sim.state.bombs.push({
    id: 9000 + sim.state.bombs.length,
    tile: { ...tile },
    remainingTicks: 1,
    range,
    passThroughPlayer: false,
    kind,
    sliding: null,
  });
}

describe("slime explosion restraint", () => {
  it("does not destroy soft blocks", () => {
    const sim = new GameSimulation(OPEN_MAP);
    sim.state.softBlocks[key(5, 1)] = "cargo";
    injectBomb(sim, { x: 4, y: 1 }, "slime", 3);
    sim.step(IDLE);
    expect(sim.state.softBlocks[key(5, 1)]).toBe("cargo");
  });

  it("plasma still destroys soft blocks", () => {
    const sim = new GameSimulation(OPEN_MAP);
    sim.state.softBlocks[key(5, 1)] = "cargo";
    injectBomb(sim, { x: 4, y: 1 }, "plasma", 3);
    sim.step(IDLE);
    expect(sim.state.softBlocks[key(5, 1)]).toBeUndefined();
  });

  it.each(["shambler", "crawler", "broodmass"] as const)(
    "does not damage a %s caught in the blast",
    (type) => {
      const sim = new GameSimulation({
        ...OPEN_MAP,
        enemySpawns: [{ type, tile: { x: 5, y: 1 } }],
      });
      // broodmass is a boss trigger and arrives on the first tick
      if (type === "broodmass") sim.step(IDLE);
      const enemy = sim.state.enemies[0];
      if (!enemy) throw new Error("no enemy");
      sim.state.explosions.push({
        id: 9100,
        tiles: [{ x: Math.floor(enemy.position.x), y: Math.floor(enemy.position.y) }],
        remainingTicks: 5,
        kind: "slime",
      });
      sim.step(IDLE);
      expect(enemy.hitsTaken).toBe(0);
      expect(enemy.alive).toBe(true);
    },
  );

  it("plasma still hurts a shambler", () => {
    const sim = new GameSimulation({
      ...OPEN_MAP,
      enemySpawns: [{ type: "shambler", tile: { x: 5, y: 1 } }],
    });
    const enemy = sim.state.enemies[0];
    if (!enemy) throw new Error("no enemy");
    sim.state.explosions.push({
      id: 9101,
      tiles: [{ x: Math.floor(enemy.position.x), y: Math.floor(enemy.position.y) }],
      remainingTicks: 5,
      kind: "plasma",
    });
    sim.step(IDLE);
    expect(enemy.hitsTaken).toBeGreaterThan(0);
  });

  it("still kills the player", () => {
    const sim = new GameSimulation(OPEN_MAP);
    sim.state.explosions.push({
      id: 9102,
      tiles: [{ x: 1, y: 1 }],
      remainingTicks: 5,
      kind: "slime",
    });
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "player-killed")).toBe(true);
  });
});

describe("powerup destruction", () => {
  function withRevealedPowerup(): GameSimulation {
    const sim = new GameSimulation({
      ...OPEN_MAP,
      hiddenPowerups: [{ type: "bomb-capacity", tile: { x: 5, y: 1 } }],
    });
    const powerup = sim.state.powerups[0];
    if (!powerup) throw new Error("no powerup");
    powerup.revealed = true;
    return sim;
  }

  it("a plasma blast destroys a revealed powerup and spawns three shamblers", () => {
    const sim = withRevealedPowerup();
    injectBomb(sim, { x: 4, y: 1 }, "plasma");
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "powerup-destroyed")).toBe(true);
    expect(sim.state.powerups.length).toBe(0);
    const shamblers = sim.state.enemies.filter((enemy) => enemy.type === "shambler");
    expect(shamblers.length).toBe(3);
    expect(events.some((event) => event.type === "punishers-spawned")).toBe(true);
  });

  it("a slime blast also destroys a revealed powerup", () => {
    const sim = withRevealedPowerup();
    injectBomb(sim, { x: 4, y: 1 }, "slime");
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "powerup-destroyed")).toBe(true);
    expect(sim.state.powerups.length).toBe(0);
    expect(sim.state.enemies.filter((enemy) => enemy.type === "shambler").length).toBe(3);
  });

  it("a powerup survives the blast that reveals it", () => {
    const sim = new GameSimulation({
      ...OPEN_MAP,
      hiddenPowerups: [{ type: "bomb-capacity", tile: { x: 5, y: 1 } }],
    });
    sim.state.softBlocks[key(5, 1)] = "cargo";
    injectBomb(sim, { x: 4, y: 1 }, "plasma");
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "powerup-revealed")).toBe(true);
    expect(events.some((event) => event.type === "powerup-destroyed")).toBe(false);
    expect(sim.state.powerups.length).toBe(1);
    expect(sim.state.enemies.length).toBe(0);
  });

  it("a second blast destroys the now-revealed powerup", () => {
    const sim = new GameSimulation({
      ...OPEN_MAP,
      hiddenPowerups: [{ type: "bomb-capacity", tile: { x: 5, y: 1 } }],
    });
    sim.state.softBlocks[key(5, 1)] = "cargo";
    injectBomb(sim, { x: 4, y: 1 }, "plasma");
    sim.step(IDLE);
    expect(sim.state.powerups.length).toBe(1);
    injectBomb(sim, { x: 4, y: 1 }, "plasma");
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "powerup-destroyed")).toBe(true);
    expect(sim.state.powerups.length).toBe(0);
  });
});

describe("exit blast punishment", () => {
  function withRevealedExit(): GameSimulation {
    const sim = new GameSimulation(OPEN_MAP);
    sim.state.exit.revealed = true;
    return sim;
  }

  it("spawns two shamblers and one crawler when plasma hits the revealed exit tile", () => {
    const sim = withRevealedExit();
    injectBomb(sim, { x: 7, y: 1 }, "plasma");
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "punishers-spawned")).toBe(true);
    expect(sim.state.enemies.filter((enemy) => enemy.type === "shambler").length).toBe(2);
    expect(sim.state.enemies.filter((enemy) => enemy.type === "crawler").length).toBe(1);
  });

  it("the revealing blast itself does not punish", () => {
    const sim = new GameSimulation(OPEN_MAP);
    sim.state.softBlocks[key(9, 1)] = "cargo";
    expect(sim.state.exit.revealed).toBe(false);
    injectBomb(sim, { x: 7, y: 1 }, "plasma");
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "exit-revealed")).toBe(true);
    expect(events.some((event) => event.type === "punishers-spawned")).toBe(false);
    expect(sim.state.enemies.length).toBe(0);
  });

  it("a repeat blast on the now-revealed exit punishes", () => {
    const sim = new GameSimulation(OPEN_MAP);
    sim.state.softBlocks[key(9, 1)] = "cargo";
    injectBomb(sim, { x: 7, y: 1 }, "plasma");
    sim.step(IDLE);
    expect(sim.state.enemies.length).toBe(0);
    injectBomb(sim, { x: 7, y: 1 }, "plasma");
    sim.step(IDLE);
    expect(sim.state.enemies.length).toBe(3);
  });

  it("slime hitting the revealed exit tile also punishes", () => {
    const sim = withRevealedExit();
    injectBomb(sim, { x: 7, y: 1 }, "slime");
    sim.step(IDLE);
    expect(sim.state.enemies.length).toBe(3);
  });

  it("punishers never spawn inside soft blocks", () => {
    const sim = withRevealedExit();
    sim.state.softBlocks[key(9, 1)] = "cargo";
    injectBomb(sim, { x: 7, y: 1 }, "slime", 3);
    sim.step(IDLE);
    expect(sim.state.enemies.length).toBe(3);
    for (const enemy of sim.state.enemies) {
      const tile = { x: Math.floor(enemy.position.x), y: Math.floor(enemy.position.y) };
      expect(sim.state.softBlocks[key(tile.x, tile.y)]).toBeUndefined();
    }
  });

  it("never destroys the exit itself even under repeated blasts", () => {
    const sim = withRevealedExit();
    injectBomb(sim, { x: 7, y: 1 }, "plasma");
    sim.step(IDLE);
    injectBomb(sim, { x: 7, y: 1 }, "plasma");
    sim.step(IDLE);
    expect(sim.state.exit.revealed).toBe(true);
    expect(sim.state.enemies.length).toBe(6);
  });

  it("does not punish when the blast misses the exit tile", () => {
    const sim = withRevealedExit();
    injectBomb(sim, { x: 3, y: 1 }, "plasma");
    sim.step(IDLE);
    expect(sim.state.enemies.length).toBe(0);
  });
});
