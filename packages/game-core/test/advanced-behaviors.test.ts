import { describe, expect, it } from "vitest";
import {
  CLASSIC_RULESET,
  GameSimulation,
  type GameMapRuntime,
  type PlayerInput,
} from "../src/index.js";

const IDLE: PlayerInput = { moveX: 0, moveY: 0, placeBomb: false, sprint: false };

/**
 * Straight corridor row 1 with a T-junction pocket at row 3 reachable through
 * column 4, so direction choices are never forced by the geometry alone.
 * "c" tiles place soft cargo blocks for line-of-sight interruption tests.
 */
const CHASE_MAP: GameMapRuntime = {
  layout: [
    "#########",
    "#.......#",
    "####.####",
    "####.####",
    "#########",
  ],
  playerSpawn: { x: 1, y: 1 },
  enemySpawns: [],
  hiddenPowerups: [],
  exitTile: { x: 7, y: 1 },
  pressureSpawns: [],
  randomSeed: 42,
};

function withEnemies(
  map: GameMapRuntime,
  spawns: readonly { type: "shambler" | "crawler" | "broodmass"; tile: { x: number; y: number } }[],
): GameMapRuntime {
  return { ...map, enemySpawns: spawns.map((spawn) => ({ ...spawn })) };
}

function stepMany(sim: GameSimulation, count: number): void {
  for (let index = 0; index < count; index += 1) sim.step(IDLE);
}

describe("crawler line-of-sight chase", () => {
  it("turns toward the player at tile centers when the corridor is clear", () => {
    const sim = new GameSimulation(
      withEnemies(CHASE_MAP, [{ type: "crawler", tile: { x: 4, y: 1 } }]),
    );
    // Crawler moving away from the player, who stands at the west end of row 1.
    sim.state.enemies = sim.state.enemies.map((enemy) => ({
      ...enemy,
      direction: { x: 1, y: 0 },
      position: { x: 4.5, y: 1.5 },
    }));
    sim.state.player.position = { x: 1.5, y: 1.5 };
    sim.step(IDLE);
    const crawler = sim.state.enemies[0];
    // Random choice excludes reversal, so only chase logic can pick -x here.
    expect(crawler?.direction).toEqual({ x: -1, y: 0 });
  });

  it("covers more ground per tick while the player is visible", () => {
    const clear = new GameSimulation(
      withEnemies(CHASE_MAP, [{ type: "crawler", tile: { x: 6, y: 1 } }]),
    );
    clear.state.player.position = { x: 1.5, y: 1.5 };
    stepMany(clear, 20);
    const clearDistance = 6.5 - (clear.state.enemies[0]?.position.x ?? 6.5);

    const blockedLayout = [
      "#########",
      "#Pc.....#",
      "####.####",
      "####.####",
      "#########",
    ];
    const blockedMap: GameMapRuntime = { ...CHASE_MAP, layout: blockedLayout };
    const blocked = new GameSimulation(
      withEnemies(blockedMap, [{ type: "crawler", tile: { x: 6, y: 1 } }]),
    );
    blocked.state.player.position = { x: 1.5, y: 1.5 };
    stepMany(blocked, 20);
    const blockedDistance = 6.5 - (blocked.state.enemies[0]?.position.x ?? 6.5);

    const expectedRatio = CLASSIC_RULESET.crawlerChaseSpeedMultiplier;
    expect(clearDistance).toBeGreaterThan(blockedDistance * 1.2);
    expect(clearDistance / blockedDistance).toBeCloseTo(expectedRatio, 1);
  });

  it("does not turn toward the player through a soft block", () => {
    const blockedLayout = [
      "#########",
      "#Pc.....#",
      "####.####",
      "####.####",
      "#########",
    ];
    const blockedMap: GameMapRuntime = { ...CHASE_MAP, layout: blockedLayout };
    const sim = new GameSimulation(
      withEnemies(blockedMap, [{ type: "crawler", tile: { x: 4, y: 1 } }]),
    );
    // Same row as the player but with a cargo block between them: reversal is
    // excluded from the random choice, so only broken line-of-sight logic
    // could turn the crawler back toward the player.
    sim.state.enemies = sim.state.enemies.map((enemy) => ({
      ...enemy,
      direction: { x: 1, y: 0 },
      position: { x: 4.5, y: 1.5 },
    }));
    sim.state.player.position = { x: 1.5, y: 1.5 };
    sim.step(IDLE);
    const crawler = sim.state.enemies[0];
    expect(crawler?.direction).not.toEqual({ x: -1, y: 0 });
  });

  it("shamblers never chase", () => {
    const sim = new GameSimulation(
      withEnemies(CHASE_MAP, [{ type: "shambler", tile: { x: 4, y: 1 } }]),
    );
    sim.state.enemies = sim.state.enemies.map((enemy) => ({
      ...enemy,
      direction: { x: 1, y: 0 },
      position: { x: 4.5, y: 1.5 },
    }));
    sim.state.player.position = { x: 1.5, y: 1.5 };
    sim.step(IDLE);
    const shambler = sim.state.enemies[0];
    // Shambler preference continues straight; reversal is never preferred.
    expect(shambler?.direction).toEqual({ x: 1, y: 0 });
  });
});

const BOSS_MAP: GameMapRuntime = {
  layout: [
    "#########",
    "#P......#",
    "#########",
    "#.......#",
    "#########",
  ],
  playerSpawn: { x: 1, y: 1 },
  enemySpawns: [
    { type: "shambler", tile: { x: 1, y: 3 } },
    { type: "broodmass", tile: { x: 7, y: 3 } },
  ],
  hiddenPowerups: [],
  exitTile: { x: 7, y: 1 },
  pressureSpawns: [],
  randomSeed: 42,
};

describe("broodmass boss trigger", () => {
  it("does not spawn broodmass at match start", () => {
    const sim = new GameSimulation(BOSS_MAP);
    expect(sim.state.enemies.some((enemy) => enemy.type === "broodmass")).toBe(false);
    expect(sim.state.enemies.some((enemy) => enemy.type === "shambler")).toBe(true);
  });

  it("spawns the broodmass once the last other enemy dies", () => {
    const sim = new GameSimulation(BOSS_MAP);
    sim.state.enemies = sim.state.enemies.map((enemy) => ({ ...enemy, alive: false }));
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "boss-spawned")).toBe(true);
    const boss = sim.state.enemies.find((enemy) => enemy.type === "broodmass");
    expect(boss?.alive).toBe(true);
  });

  it("never spawns twice", () => {
    const sim = new GameSimulation(BOSS_MAP);
    sim.state.enemies = sim.state.enemies.map((enemy) => ({ ...enemy, alive: false }));
    sim.step(IDLE);
    sim.state.enemies = sim.state.enemies.map((enemy) => ({ ...enemy, alive: false }));
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "boss-spawned")).toBe(false);
    expect(sim.state.enemies.filter((enemy) => enemy.type === "broodmass")).toHaveLength(1);
  });

  it("keeps the exit locked until the boss is dead", () => {
    const sim = new GameSimulation(BOSS_MAP);
    sim.state.exit.revealed = true;
    sim.state.enemies = sim.state.enemies.map((enemy) => ({ ...enemy, alive: false }));
    sim.step(IDLE);
    expect(sim.state.exit.unlocked).toBe(false);
    sim.state.enemies = sim.state.enemies.map((enemy) => ({ ...enemy, alive: false }));
    sim.step(IDLE);
    expect(sim.state.exit.unlocked).toBe(true);
  });

  it("spawns immune to explosions already burning", () => {
    const sim = new GameSimulation(BOSS_MAP);
    sim.state.explosions.push({
      id: 99,
      tiles: [{ x: 7, y: 3 }],
      remainingTicks: 8,
      kind: "plasma",
    });
    sim.state.enemies = sim.state.enemies.map((enemy) => ({ ...enemy, alive: false }));
    sim.step(IDLE);
    const boss = sim.state.enemies.find((enemy) => enemy.type === "broodmass");
    expect(boss).toBeDefined();
    expect(boss?.hitExplosionIds).toContain(99);
    stepMany(sim, 10);
    expect(boss?.hitsTaken).toBe(0);
    expect(boss?.alive).toBe(true);
  });

  it("waits while any non-broodmass enemy is alive", () => {
    const sim = new GameSimulation(BOSS_MAP);
    stepMany(sim, 30);
    expect(sim.state.enemies.some((enemy) => enemy.type === "broodmass")).toBe(false);
  });
});
