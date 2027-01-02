import { describe, expect, it } from "vitest";
import {
  CLASSIC_RULESET,
  GameSimulation,
  tileCenter,
  type GameMapRuntime,
  type PlayerInput,
} from "../src/index.js";

const IDLE: PlayerInput = { moveX: 0, moveY: 0, placeBomb: false, sprint: false };

/**
 * Corridor map: both the player and the monsters sit in forced-movement
 * corridors. The horizontal corridor row 5 gives monsters a deterministic
 * bounce path with exactly one open direction at each end.
 */
const CORRIDOR_MAP: GameMapRuntime = {
  layout: [
    "#########",
    "#P......#",
    "#########",
    "#########",
    "#########",
    "#.......#",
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
  spawns: readonly { type: "shambler" | "crawler" | "broodmass"; tile: { x: number; y: number } }[],
): GameMapRuntime {
  return { ...CORRIDOR_MAP, enemySpawns: spawns.map((spawn) => ({ ...spawn })) };
}

function stepMany(sim: GameSimulation, count: number): void {
  for (let index = 0; index < count; index += 1) sim.step(IDLE);
}

/**
 * Broodmass is a boss trigger: it never spawns initially and arrives on the
 * first tick once no other enemies block it. Tests exercising broodmass
 * mechanics construct a broodmass-only map and step once to receive it.
 */
function simWithBoss(
  tile: { x: number; y: number } = { x: 1, y: 5 },
): GameSimulation {
  const sim = new GameSimulation(withEnemies([{ type: "broodmass", tile }]));
  sim.step(IDLE);
  return sim;
}

describe("crawler poison trail", () => {
  it("tracks at most slimeTrailLength tiles behind the crawler", () => {
    const sim = new GameSimulation(withEnemies([{ type: "crawler", tile: { x: 1, y: 5 } }]));
    stepMany(sim, 300);
    const crawler = sim.state.enemies.find((enemy) => enemy.type === "crawler");
    expect(crawler).toBeDefined();
    expect(crawler?.trailTiles.length).toBeLessThanOrEqual(CLASSIC_RULESET.slimeTrailLength);
    expect(crawler?.trailTiles.length).toBeGreaterThan(0);
    for (const tile of crawler?.trailTiles ?? []) {
      expect(tile.y).toBe(5);
    }
  });

  it("deduplicates tiles when the crawler reverses along its own path", () => {
    const sim = new GameSimulation(withEnemies([{ type: "crawler", tile: { x: 1, y: 5 } }]));
    stepMany(sim, 600);
    const crawler = sim.state.enemies.find((enemy) => enemy.type === "crawler");
    const keys = (crawler?.trailTiles ?? []).map((tile) => `${tile.x},${tile.y}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("kills the player standing on a trail tile", () => {
    const sim = new GameSimulation(withEnemies([{ type: "crawler", tile: { x: 1, y: 5 } }]));
    sim.state.enemies = sim.state.enemies.map((enemy) => ({
      ...enemy,
      trailTiles: [{ x: 2, y: 1 }],
    }));
    sim.state.player.position = { x: 2.5, y: 1.5 };
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "player-killed")).toBe(true);
    expect(sim.state.status).toBe("defeat");
  });

  it("does not kill a player on the trail of a dead crawler", () => {
    const sim = new GameSimulation(withEnemies([{ type: "crawler", tile: { x: 1, y: 5 } }]));
    sim.state.enemies = sim.state.enemies.map((enemy) => ({
      ...enemy,
      alive: false,
      trailTiles: [{ x: 2, y: 1 }],
    }));
    sim.state.player.position = { x: 2.5, y: 1.5 };
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "player-killed")).toBe(false);
    expect(sim.state.player.alive).toBe(true);
  });

  it("shamblers leave no trail", () => {
    const sim = new GameSimulation(withEnemies([{ type: "shambler", tile: { x: 1, y: 5 } }]));
    stepMany(sim, 300);
    for (const enemy of sim.state.enemies) {
      expect(enemy.trailTiles).toHaveLength(0);
    }
  });

  it("broodmasses leave no trail", () => {
    const sim = simWithBoss();
    stepMany(sim, 300);
    for (const enemy of sim.state.enemies) {
      expect(enemy.trailTiles).toHaveLength(0);
    }
  });
});

describe("broodmass hit points", () => {
  function coverWithExplosion(sim: GameSimulation, explosionId: number): void {
    const broodmass = sim.state.enemies.find((enemy) => enemy.type === "broodmass");
    if (!broodmass) throw new Error("no broodmass in sim");
    const tile = {
      x: Math.floor(broodmass.position.x),
      y: Math.floor(broodmass.position.y),
    };
    sim.state.explosions.push({
      id: explosionId,
      tiles: [tile],
      remainingTicks: CLASSIC_RULESET.explosionDurationTicks,
      kind: "plasma",
    });
  }

  it("survives the first two hits and dies on the third", () => {
    const sim = simWithBoss();
    const broodmass = () => sim.state.enemies.find((enemy) => enemy.type === "broodmass");

    coverWithExplosion(sim, 1001);
    let events = sim.step(IDLE);
    expect(events.some((event) => event.type === "enemy-hit")).toBe(true);
    expect(broodmass()?.alive).toBe(true);
    expect(broodmass()?.hitsTaken).toBe(1);

    sim.state.explosions = [];
    coverWithExplosion(sim, 1002);
    events = sim.step(IDLE);
    expect(broodmass()?.alive).toBe(true);
    expect(broodmass()?.hitsTaken).toBe(2);

    sim.state.explosions = [];
    coverWithExplosion(sim, 1003);
    events = sim.step(IDLE);
    expect(events.some((event) => event.type === "enemy-killed")).toBe(true);
    expect(broodmass()?.alive).toBe(false);
  });

  it("counts simultaneous explosions as separate hits", () => {
    const sim = simWithBoss();
    coverWithExplosion(sim, 2001);
    coverWithExplosion(sim, 2002);
    coverWithExplosion(sim, 2003);
    const events = sim.step(IDLE);
    const broodmass = sim.state.enemies.find((enemy) => enemy.type === "broodmass");
    expect(broodmass?.hitsTaken).toBe(3);
    expect(events.some((event) => event.type === "enemy-killed")).toBe(true);
  });

  it("does not count the same explosion twice across ticks", () => {
    const sim = simWithBoss();
    coverWithExplosion(sim, 3001);
    sim.step(IDLE);
    sim.step(IDLE);
    sim.step(IDLE);
    const broodmass = sim.state.enemies.find((enemy) => enemy.type === "broodmass");
    expect(broodmass?.hitsTaken).toBe(1);
  });

  it("single-hit monsters still die from one blast", () => {
    const sim = new GameSimulation(withEnemies([{ type: "shambler", tile: { x: 1, y: 5 } }]));
    const shambler = sim.state.enemies[0];
    if (!shambler) throw new Error("no shambler");
    sim.state.explosions.push({
      id: 4001,
      tiles: [{ x: Math.floor(shambler.position.x), y: Math.floor(shambler.position.y) }],
      remainingTicks: 5,
      kind: "plasma",
    });
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "enemy-killed")).toBe(true);
  });
});

describe("broodmass slime bombs", () => {
  it("drops a slime bomb after covering slimeBombMoveTiles of movement", () => {
    const sim = new GameSimulation(withEnemies([{ type: "broodmass", tile: { x: 1, y: 5 } }]));
    let dropped: string | null = null;
    for (let index = 0; index < 900 && !dropped; index += 1) {
      const events = sim.step(IDLE);
      const drop = events.find((event) => event.type === "slime-bomb-dropped");
      if (drop) dropped = drop.type;
    }
    expect(dropped).toBe("slime-bomb-dropped");
    const slimeEvidence =
      sim.state.bombs.some((bomb) => bomb.kind === "slime") ||
      sim.state.explosions.some((explosion) => explosion.kind === "slime");
    expect(slimeEvidence).toBe(true);
  });

  it("slime bombs explode with normal blast mechanics and kill players", () => {
    const sim = new GameSimulation(withEnemies([]));
    sim.state.bombs.push({
      id: 5001,
      tile: { x: 3, y: 1 },
      remainingTicks: 1,
      range: CLASSIC_RULESET.slimeBombBlastRange,
      passThroughPlayer: false,
      kind: "slime",
    sliding: null,
    });
    sim.state.player.position = tileCenter({ x: 4, y: 1 });
    const events = sim.step(IDLE);
    const explosion = events.find((event) => event.type === "explosion-started");
    expect(explosion).toBeDefined();
    expect(events.some((event) => event.type === "player-killed")).toBe(true);
    const active = sim.state.explosions.find((candidate) => candidate.kind === "slime");
    expect(active).toBeDefined();
  });

  it("slime bomb blasts leave shamblers and crawlers unharmed", () => {
    const sim = new GameSimulation(withEnemies([{ type: "shambler", tile: { x: 1, y: 5 } }]));
    const shambler = sim.state.enemies[0];
    if (!shambler) throw new Error("no shambler");
    sim.state.explosions.push({
      id: 6001,
      tiles: [{ x: Math.floor(shambler.position.x), y: Math.floor(shambler.position.y) }],
      remainingTicks: 5,
      kind: "slime",
    });
    const events = sim.step(IDLE);
    expect(events.some((event) => event.type === "enemy-killed")).toBe(false);
    expect(shambler.alive).toBe(true);
    expect(shambler.hitsTaken).toBe(0);
  });

  it("shamblers and crawlers never drop slime bombs", () => {
    const sim = new GameSimulation(
      withEnemies([
        { type: "shambler", tile: { x: 1, y: 5 } },
        { type: "crawler", tile: { x: 7, y: 5 } },
      ]),
    );
    for (let index = 0; index < 900; index += 1) {
      const events = sim.step(IDLE);
      expect(events.some((event) => event.type === "slime-bomb-dropped")).toBe(false);
    }
  });
});

describe("enemy movement versus bombs", () => {
  it("enemies pass through bombs instead of freezing against them", () => {
    const sim = new GameSimulation(withEnemies([{ type: "shambler", tile: { x: 1, y: 5 } }]));
    sim.state.bombs.push({
      id: 9001,
      tile: { x: 4, y: 5 },
      remainingTicks: 900,
      range: 2,
      passThroughPlayer: false,
      kind: "plasma",
    sliding: null,
    });
    stepMany(sim, 400);
    const shambler = sim.state.enemies[0];
    if (!shambler) throw new Error("no shambler");
    // the corridor forces the shambler through x=4 both ways; a bomb that
    // blocked enemies would pin it at x<3.5 forever
    expect(shambler.position.x).toBeGreaterThan(4.5);
  });

  it("broodmass is immune to slime explosions but not plasma", () => {
    const sim = simWithBoss();
    const broodmass = () => sim.state.enemies.find((enemy) => enemy.type === "broodmass");
    const tile = () => ({
      x: Math.floor(broodmass()?.position.x ?? 0),
      y: Math.floor(broodmass()?.position.y ?? 0),
    });

    sim.state.explosions.push({
      id: 9101,
      tiles: [tile()],
      remainingTicks: CLASSIC_RULESET.explosionDurationTicks,
      kind: "slime",
    });
    sim.step(IDLE);
    expect(broodmass()?.hitsTaken).toBe(0);
    expect(broodmass()?.alive).toBe(true);

    sim.state.explosions = [];
    sim.state.explosions.push({
      id: 9102,
      tiles: [tile()],
      remainingTicks: CLASSIC_RULESET.explosionDurationTicks,
      kind: "plasma",
    });
    sim.step(IDLE);
    expect(broodmass()?.hitsTaken).toBe(1);
  });

  it("broodmass does not freeze on top of its own freshly dropped slime bomb", () => {
    const sim = new GameSimulation(withEnemies([{ type: "broodmass", tile: { x: 1, y: 5 } }]));
    let dropTick = -1;
    for (let index = 0; index < 900 && dropTick < 0; index += 1) {
      const events = sim.step(IDLE);
      if (events.some((event) => event.type === "slime-bomb-dropped")) dropTick = index;
    }
    expect(dropTick).toBeGreaterThanOrEqual(0);
    const positionAtDrop = { ...sim.state.enemies[0]!.position };
    stepMany(sim, 30);
    const after = sim.state.enemies[0]!.position;
    const moved = Math.hypot(after.x - positionAtDrop.x, after.y - positionAtDrop.y);
    expect(moved).toBeGreaterThan(0.1);
  });
});
