import { describe, expect, it } from "vitest";
import {
  CLASSIC_RULESET,
  GameSimulation,
  tileCenter,
  tileKey,
  type GameEvent,
  type GameMapRuntime,
  type PlayerInput,
} from "../src/index.js";

const TEST_MAP: GameMapRuntime = {
  layout: [
    "#######",
    "#P.c..#",
    "#.#c#.#",
    "#.....#",
    "#.#c#.#",
    "#.....#",
    "#######",
  ],
  playerSpawn: { x: 1, y: 1 },
  enemySpawns: [{ type: "shambler", tile: { x: 5, y: 5 } }],
  hiddenPowerups: [{ type: "bomb-capacity", tile: { x: 3, y: 1 } }],
  exitTile: { x: 3, y: 4 },
  pressureSpawns: [{ type: "crawler", tile: { x: 1, y: 5 } }],
  randomSeed: 123,
};

const IDLE: PlayerInput = { moveX: 0, moveY: 0, placeBomb: false, sprint: false };
const PLACE: PlayerInput = { moveX: 0, moveY: 0, placeBomb: true, sprint: false };

function stepMany(sim: GameSimulation, count: number, input: PlayerInput = IDLE): void {
  for (let index = 0; index < count; index += 1) sim.step(input);
}

describe("GameSimulation", () => {
  it("starts with the classic single-bomb loadout", () => {
    const sim = new GameSimulation(TEST_MAP);
    expect(sim.state.status).toBe("running");
    expect(sim.state.player.position).toEqual({ x: 1.5, y: 1.5 });
    expect(sim.state.player.bombCapacity).toBe(CLASSIC_RULESET.initialBombCapacity);
    expect(sim.state.player.blastRange).toBe(CLASSIC_RULESET.initialBlastRange);
    expect(sim.state.enemies).toHaveLength(1);
  });

  it("places a bomb and stops its blast at the first soft block", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    sim.step(PLACE);
    const bomb = sim.state.bombs[0];
    expect(bomb).toBeDefined();
    expect(bomb?.tile).toEqual({ x: 1, y: 1 });

    const keys = sim.previewBlastTiles(bomb?.id ?? -1).map((tile) => tileKey(tile));
    expect(keys).toContain("3,1");
    expect(keys).not.toContain("4,1");
  });

  it("detonates after the fuse, destroys the soft block and reveals its powerup", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    sim.step(PLACE);
    sim.state.player.position = { x: 5.5, y: 3.5 };
    stepMany(sim, CLASSIC_RULESET.bombFuseTicks - 1);

    expect(sim.state.softBlocks["3,1"]).toBeUndefined();
    expect(sim.state.powerups[0]?.revealed).toBe(true);
    expect(sim.state.explosions.length).toBeGreaterThan(0);
  });

  it("collects a revealed bomb-capacity powerup", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    sim.step(PLACE);
    sim.state.player.position = { x: 5.5, y: 3.5 };
    stepMany(sim, CLASSIC_RULESET.bombFuseTicks - 1);
    stepMany(sim, CLASSIC_RULESET.explosionDurationTicks + 1);

    sim.state.player.position = { x: 3.5, y: 1.5 };
    sim.step(IDLE);
    expect(sim.state.player.bombCapacity).toBe(CLASSIC_RULESET.initialBombCapacity + 1);
    expect(sim.state.powerups).toHaveLength(0);
  });

  it("chain-detonates a bomb caught in another blast", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    sim.state.player.bombCapacity = 2;
    sim.step(PLACE);
    sim.state.player.position = { x: 2.5, y: 1.5 };
    sim.step(PLACE);
    sim.state.player.position = { x: 5.5, y: 3.5 };
    expect(sim.state.bombs).toHaveLength(2);

    stepMany(sim, CLASSIC_RULESET.bombFuseTicks - 2);
    expect(sim.state.bombs).toHaveLength(0);
    expect(sim.state.explosions.length).toBe(2);
  });

  it("spawns pressure enemies when the timer expires", () => {
    const rules = { ...CLASSIC_RULESET, timeLimitSeconds: 0 };
    const sim = new GameSimulation(TEST_MAP, rules);
    const events = sim.step(IDLE);
    expect(sim.state.pressureSpawned).toBe(true);
    expect(sim.state.enemies).toHaveLength(2);
    expect(events.some((event) => event.type === "pressure-spawned")).toBe(true);
  });
});



describe("movement and collision", () => {
  it("moves through open floor and clamps before a soft blocker", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    for (let index = 0; index < CLASSIC_RULESET.tickRate; index += 1) {
      sim.step({ moveX: 1, moveY: 0, placeBomb: false, sprint: false });
    }

    expect(sim.state.player.position.x).toBeGreaterThan(2.2);
    expect(sim.state.player.position.x).toBeLessThan(2.7);
    expect(sim.state.player.position.y).toBeCloseTo(1.5);
  });

  it("covers more ground while sprinting at the same input", () => {
    const walk = new GameSimulation(TEST_MAP);
    walk.state.enemies = [];
    const run = new GameSimulation(TEST_MAP);
    run.state.enemies = [];
    const walkStart = walk.state.player.position.x;
    const runStart = run.state.player.position.x;
    for (let index = 0; index < 5; index += 1) {
      walk.step({ moveX: 1, moveY: 0, placeBomb: false, sprint: false });
      run.step({ moveX: 1, moveY: 0, placeBomb: false, sprint: true });
    }

    const walked = walk.state.player.position.x - walkStart;
    const sprinted = run.state.player.position.x - runStart;
    expect(sprinted).toBeGreaterThan(walked);
    expect(sprinted / walked).toBeCloseTo(CLASSIC_RULESET.sprintSpeedMultiplier, 1);
  });

  it("lets the player leave a new bomb, then makes that bomb solid", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    sim.step(PLACE);
    const bomb = sim.state.bombs[0];
    if (!bomb) throw new Error("missing placed bomb");

    for (let index = 0; index < 10; index += 1) {
      sim.step({ moveX: 1, moveY: 0, placeBomb: false, sprint: false });
    }
    expect(bomb.passThroughPlayer).toBe(false);

    for (let index = 0; index < 20; index += 1) {
      sim.step({ moveX: -1, moveY: 0, placeBomb: false, sprint: false });
    }
    expect(sim.state.player.position.x).toBeGreaterThan(2.29);
  });
});

describe("terminal rules", () => {
  it("kills the player when they remain in their own blast", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    sim.step(PLACE);
    stepMany(sim, CLASSIC_RULESET.bombFuseTicks - 1);

    expect(sim.state.player.alive).toBe(false);
    expect(sim.state.status).toBe("defeat");
  });

  it("kills an enemy caught in a blast", () => {
    const rules = { ...CLASSIC_RULESET, shamblerSpeedTilesPerSecond: 0 };
    const sim = new GameSimulation(TEST_MAP, rules);
    const enemy = sim.state.enemies[0];
    if (!enemy) throw new Error("missing test enemy");
    enemy.position = { x: 2.5, y: 1.5 };

    sim.step(PLACE);
    sim.state.player.position = { x: 5.5, y: 3.5 };
    const events: GameEvent[] = [];
    for (let index = 0; index < CLASSIC_RULESET.bombFuseTicks - 1; index += 1) {
      events.push(...sim.step(IDLE));
    }

    expect(enemy.alive).toBe(false);
    expect(events.some((event) => event.type === "enemy-killed")).toBe(true);
  });

  it("kills the player on enemy contact", () => {
    const sim = new GameSimulation(TEST_MAP);
    const enemy = sim.state.enemies[0];
    if (!enemy) throw new Error("missing test enemy");
    enemy.position = { x: 1.6, y: 1.5 };

    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "player-killed")).toBe(true);
    expect(sim.state.status).toBe("defeat");
  });

  it("reveals, unlocks and completes the exit objective", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    sim.state.player.bombCapacity = 2;

    sim.step(PLACE);
    sim.state.player.position = tileCenter({ x: 3, y: 3 });
    sim.step(PLACE);
    sim.state.player.position = tileCenter({ x: 5, y: 5 });
    stepMany(sim, CLASSIC_RULESET.bombFuseTicks);

    expect(sim.state.exit.revealed).toBe(true);
    sim.state.enemies = [];
    stepMany(sim, CLASSIC_RULESET.explosionDurationTicks + 1);
    sim.step(IDLE);
    expect(sim.state.exit.unlocked).toBe(true);

    sim.state.player.position = tileCenter(sim.state.exit.tile);
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "victory")).toBe(true);
    expect(sim.state.status).toBe("victory");
  });

  it("produces identical enemy movement for identical seeds", () => {
    const rules = { ...CLASSIC_RULESET, timeLimitSeconds: 0 };
    const first = new GameSimulation(TEST_MAP, rules);
    const second = new GameSimulation(TEST_MAP, rules);
    stepMany(first, 80);
    stepMany(second, 80);

    expect(first.state.enemies.map((enemy) => [enemy.position.x, enemy.position.y, enemy.direction.x, enemy.direction.y]))
      .toEqual(second.state.enemies.map((enemy) => [enemy.position.x, enemy.position.y, enemy.direction.x, enemy.direction.y]));
  });

  it("relocks a revealed exit when timeout pressure enemies appear", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    sim.state.exit.revealed = true;
    sim.step(IDLE);
    expect(sim.state.exit.unlocked).toBe(true);

    sim.state.timeRemainingTicks = 1;
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "pressure-spawned")).toBe(true);
    expect(events.some((event) => event.type === "exit-locked")).toBe(true);
    expect(sim.state.exit.unlocked).toBe(false);
  });

  it("applies blast-range and speed powerups", () => {
    const sim = new GameSimulation(TEST_MAP);
    sim.state.enemies = [];
    sim.state.powerups = [
      { id: 10, type: "blast-range", tile: { x: 1, y: 1 }, revealed: true },
    ];
    sim.step(IDLE);
    expect(sim.state.player.blastRange).toBe(CLASSIC_RULESET.initialBlastRange + 1);

    sim.state.powerups = [
      { id: 11, type: "speed", tile: { x: 1, y: 1 }, revealed: true },
    ];
    sim.step(IDLE);
    expect(sim.state.player.speedTilesPerSecond).toBeCloseTo(
      CLASSIC_RULESET.initialSpeedTilesPerSecond + CLASSIC_RULESET.speedPowerUpStep,
    );
  });
});
