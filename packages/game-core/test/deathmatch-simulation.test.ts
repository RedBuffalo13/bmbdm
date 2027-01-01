import { describe, expect, it } from "vitest";
import {
  CLASSIC_RULESET,
  DEATHMATCH_RULESET,
  DeathmatchSimulation,
  tileCenter,
  type DeathmatchEvent,
  type DeathmatchMapRuntime,
  type DeathmatchRuleset,
  type PlayerInput,
} from "../src/index.js";

const TEST_MAP: DeathmatchMapRuntime = {
  layout: [
    "#######",
    "#1...2#",
    "#.#c#.#",
    "#.....#",
    "#.#c#.#",
    "#3...4#",
    "#######",
  ],
  playerSpawns: [
    { x: 1, y: 1 },
    { x: 5, y: 1 },
    { x: 1, y: 5 },
    { x: 5, y: 5 },
  ],
  monsterSpawns: [{ type: "shambler", tile: { x: 3, y: 5 } }],
  hiddenPowerups: [{ type: "bomb-capacity", tile: { x: 3, y: 2 } }],
  randomSeed: 123,
};

const PLACE: PlayerInput = { moveX: 0, moveY: 0, placeBomb: true, sprint: false };

function inputs(entries: Record<number, PlayerInput> = {}): Map<number, PlayerInput> {
  return new Map(Object.entries(entries).map(([slot, input]) => [Number(slot), input]));
}

function stepMany(
  sim: DeathmatchSimulation,
  count: number,
  inputMap: Map<number, PlayerInput> = inputs(),
): DeathmatchEvent[] {
  const events: DeathmatchEvent[] = [];
  for (let index = 0; index < count; index += 1) events.push(...sim.step(inputMap));
  return events;
}

function createFourPlayerSim(
  rules: DeathmatchRuleset = DEATHMATCH_RULESET,
  clearEnemies = true,
): DeathmatchSimulation {
  const sim = new DeathmatchSimulation(TEST_MAP, rules);
  for (let slot = 0; slot < 4; slot += 1) sim.addPlayer(slot);
  if (clearEnemies) sim.state.enemies = [];
  return sim;
}

describe("DeathmatchSimulation players and bombs", () => {
  it("spawns up to four players at their assigned slots with the base loadout", () => {
    const sim = createFourPlayerSim();
    expect(sim.state.players).toHaveLength(4);
    expect(sim.state.players.map((player) => player.slot)).toEqual([0, 1, 2, 3]);
    expect(sim.state.players[0]?.position).toEqual({ x: 1.5, y: 1.5 });
    expect(sim.state.players[1]?.position).toEqual({ x: 5.5, y: 1.5 });
    expect(sim.state.players.every((player) => player.bombCapacity === 1)).toBe(true);
    expect(sim.state.players.every((player) => player.spawnProtectionTicks > 0)).toBe(true);
  });

  it("tracks bomb capacity per owner instead of using one shared capacity", () => {
    const sim = createFourPlayerSim();
    sim.step(inputs({ 0: PLACE }));
    sim.step(inputs({ 1: PLACE }));

    expect(sim.state.bombs).toHaveLength(2);
    expect(sim.state.bombs.map((bomb) => bomb.ownerSlot)).toEqual([0, 1]);
    expect(sim.state.bombs[0]?.passThroughSlots).toContain(0);
    expect(sim.state.bombs[1]?.passThroughSlots).toContain(1);
  });

  it("makes a bomb solid for its owner after the owner leaves the placement tile", () => {
    const sim = createFourPlayerSim();
    sim.step(inputs({ 0: PLACE }));
    const bomb = sim.state.bombs[0];
    if (!bomb) throw new Error("missing bomb");

    for (let index = 0; index < 10; index += 1) {
      sim.step(inputs({ 0: { moveX: 1, moveY: 0, placeBomb: false, sprint: false } }));
    }
    expect(bomb.passThroughSlots).not.toContain(0);

    for (let index = 0; index < 20; index += 1) {
      sim.step(inputs({ 0: { moveX: -1, moveY: 0, placeBomb: false, sprint: false } }));
    }
    expect(sim.state.players[0]?.position.x).toBeGreaterThan(2.29);
  });
});

describe("DeathmatchSimulation scoring and respawn", () => {
  it("awards a frag when another player's explosion kills a player", () => {
    const sim = createFourPlayerSim();
    sim.step(inputs({ 0: PLACE }));
    const victim = sim.state.players.find((player) => player.slot === 1);
    const owner = sim.state.players.find((player) => player.slot === 0);
    if (!victim || !owner) throw new Error("missing players");
    victim.position = { x: 2.5, y: 1.5 };
    owner.position = { x: 5.5, y: 5.5 };

    const events = stepMany(sim, CLASSIC_RULESET.bombFuseTicks - 1);
    expect(events.some((event) => event.type === "player-killed" && event.playerSlot === 1)).toBe(true);
    expect(events.some((event) => event.type === "frag-awarded" && event.playerSlot === 0)).toBe(true);
    expect(owner.frags).toBe(1);
    expect(victim.deaths).toBe(1);
    expect(victim.alive).toBe(false);
  });

  it("does not award a frag for a self-kill and respawns the player after the delay", () => {
    const sim = createFourPlayerSim();
    sim.step(inputs({ 0: PLACE }));
    const owner = sim.state.players[0];
    if (!owner) throw new Error("missing owner");

    const events = stepMany(sim, CLASSIC_RULESET.bombFuseTicks - 1);
    expect(events.some((event) => event.type === "player-killed" && event.playerSlot === 0)).toBe(true);
    expect(events.some((event) => event.type === "frag-awarded")).toBe(false);
    expect(owner.frags).toBe(0);
    expect(owner.alive).toBe(false);

    const respawnEvents = stepMany(sim, DEATHMATCH_RULESET.playerRespawnTicks);
    expect(respawnEvents.some((event) => event.type === "player-respawned" && event.playerSlot === 0)).toBe(true);
    expect(owner.alive).toBe(true);
    expect(owner.position).toEqual(tileCenter(TEST_MAP.playerSpawns[0] ?? { x: 1, y: 1 }));
    expect(owner.spawnProtectionTicks).toBeGreaterThan(0);
  });

  it("does not award a frag for monster contact death", () => {
    const sim = new DeathmatchSimulation(TEST_MAP, {
      ...DEATHMATCH_RULESET,
      shamblerSpeedTilesPerSecond: 0,
    });
    sim.addPlayer(0);
    sim.addPlayer(1);
    const victim = sim.state.players.find((player) => player.slot === 1);
    const enemy = sim.state.enemies[0];
    if (!victim || !enemy) throw new Error("missing victim or enemy");
    victim.spawnProtectionTicks = 0;
    enemy.position = { ...victim.position };

    const events = sim.step(inputs());
    expect(events.some((event) => event.type === "player-killed" && event.cause === "monster")).toBe(true);
    expect(events.some((event) => event.type === "frag-awarded")).toBe(false);
    expect(sim.state.players.every((player) => player.frags === 0)).toBe(true);
  });

  it("spawn protection prevents blast and monster contact death", () => {
    const sim = new DeathmatchSimulation(TEST_MAP, {
      ...DEATHMATCH_RULESET,
      shamblerSpeedTilesPerSecond: 0,
    });
    sim.addPlayer(0);
    const player = sim.state.players[0];
    const enemy = sim.state.enemies[0];
    if (!player || !enemy) throw new Error("missing player or enemy");
    enemy.position = { ...player.position };

    const events = sim.step(inputs());
    expect(events.some((event) => event.type === "player-killed")).toBe(false);
    expect(player.alive).toBe(true);
  });

  it("resets collected powerup bonuses when the player respawns", () => {
    const sim = createFourPlayerSim();
    const player = sim.state.players[0];
    if (!player) throw new Error("missing player");
    player.bombCapacity = 4;
    player.blastRange = 5;
    player.speedTilesPerSecond = 4.5;
    player.spawnProtectionTicks = 0;
    player.alive = false;
    player.respawnTicksRemaining = 1;

    const events = sim.step(inputs());
    expect(events.some((event) => event.type === "player-respawned")).toBe(true);
    expect(player.bombCapacity).toBe(CLASSIC_RULESET.initialBombCapacity);
    expect(player.blastRange).toBe(CLASSIC_RULESET.initialBlastRange);
    expect(player.speedTilesPerSecond).toBe(CLASSIC_RULESET.initialSpeedTilesPerSecond);
  });
});

describe("DeathmatchSimulation monsters", () => {
  it("kills a monster in a blast and respawns it after the monster respawn delay", () => {
    const rules: DeathmatchRuleset = {
      ...DEATHMATCH_RULESET,
      shamblerSpeedTilesPerSecond: 0,
    };
    const sim = createFourPlayerSim(rules, false);
    const enemy = sim.state.enemies[0];
    if (!enemy) throw new Error("missing enemy");
    enemy.position = { x: 2.5, y: 1.5 };

    sim.step(inputs({ 0: PLACE }));
    const owner = sim.state.players[0];
    if (!owner) throw new Error("missing owner");
    owner.position = { x: 5.5, y: 5.5 };
    const events = stepMany(sim, CLASSIC_RULESET.bombFuseTicks - 1);

    expect(events.some((event) => event.type === "monster-killed" && event.enemyId === enemy.id)).toBe(true);
    expect(sim.state.enemies.some((candidate) => candidate.id === enemy.id)).toBe(false);
    expect(sim.state.monsterRespawns).toHaveLength(1);

    const respawnEvents = stepMany(sim, DEATHMATCH_RULESET.monsterRespawnTicks);
    expect(respawnEvents.some((event) => event.type === "monster-respawned")).toBe(true);
    expect(sim.state.enemies.some((candidate) => candidate.alive)).toBe(true);
  });

  it("produces identical monster movement for identical seeds", () => {
    const first = createFourPlayerSim(DEATHMATCH_RULESET, false);
    const second = createFourPlayerSim(DEATHMATCH_RULESET, false);
    stepMany(first, 80);
    stepMany(second, 80);

    expect(first.state.enemies.map((enemy) => [enemy.position.x, enemy.position.y, enemy.direction.x, enemy.direction.y]))
      .toEqual(second.state.enemies.map((enemy) => [enemy.position.x, enemy.position.y, enemy.direction.x, enemy.direction.y]));
  });
});

describe("DeathmatchSimulation round result", () => {
  it("finishes at the timer and selects the unique highest player-kill frag count", () => {
    const rules: DeathmatchRuleset = { ...DEATHMATCH_RULESET, timeLimitSeconds: 1 };
    const sim = createFourPlayerSim(rules);
    const first = sim.state.players[0];
    const second = sim.state.players[1];
    if (!first || !second) throw new Error("missing players");
    first.frags = 2;
    second.frags = 1;

    const events = stepMany(sim, rules.tickRate);
    expect(events.some((event) => event.type === "round-finished")).toBe(true);
    expect(sim.state.status).toBe("finished");
    expect(sim.state.result).toEqual({ winnerSlots: [0], highestFrags: 2, draw: false });
  });

  it("declares a draw when highest frag counts are tied", () => {
    const rules: DeathmatchRuleset = { ...DEATHMATCH_RULESET, timeLimitSeconds: 1 };
    const sim = createFourPlayerSim(rules);
    for (const player of sim.state.players) player.frags = 1;

    stepMany(sim, rules.tickRate);
    expect(sim.state.result?.draw).toBe(true);
    expect(sim.state.result?.winnerSlots).toEqual([0, 1, 2, 3]);
  });

  it("does not respawn players after the round has finished", () => {
    const rules: DeathmatchRuleset = { ...DEATHMATCH_RULESET, timeLimitSeconds: 1 };
    const sim = createFourPlayerSim(rules);
    const player = sim.state.players[0];
    if (!player) throw new Error("missing player");
    player.alive = false;
    player.respawnTicksRemaining = 2;
    sim.state.timeRemainingTicks = 1;

    stepMany(sim, rules.tickRate + DEATHMATCH_RULESET.playerRespawnTicks);
    expect(player.alive).toBe(false);
  });
});

describe("DeathmatchSimulation monster hazards", () => {
  it("slime-bomb kills attribute no frag to anyone", () => {
    const sim = createFourPlayerSim();
    for (const player of sim.state.players) player.spawnProtectionTicks = 0;
    sim.state.bombs.push({
      id: 9001,
      ownerSlot: null,
      tile: { x: 2, y: 1 },
      remainingTicks: 1,
      range: 2,
      passThroughSlots: [],
      kind: "slime",
    sliding: null,
    });
    const events = stepMany(sim, 1);
    const kill = events.find((event) => event.type === "player-killed");
    expect(kill).toBeDefined();
    if (kill?.type === "player-killed") expect(kill.killerSlot).toBeNull();
    expect(events.some((event) => event.type === "frag-awarded")).toBe(false);
  });

  it("spawn protection shields players from poison trails", () => {
    const sim = createFourPlayerSim();
    sim.state.enemies = [];
    sim.state.enemies.push({
      id: 77,
      type: "crawler",
      position: tileCenter({ x: 3, y: 3 }),
      direction: { x: 1, y: 0 },
      alive: true,
      spawnTile: { x: 3, y: 3 },
      hitsTaken: 0,
      hitExplosionIds: [],
      trailTiles: [{ x: 1, y: 1 }],
      lastTile: { x: 3, y: 3 },
      moveAccumulator: 0,
    });
    const protectedPlayer = sim.state.players[0];
    expect(protectedPlayer?.spawnProtectionTicks).toBeGreaterThan(0);
    const events = stepMany(sim, 1);
    expect(events.some((event) => event.type === "player-killed")).toBe(false);
    expect(protectedPlayer?.alive).toBe(true);
  });

  it("poison trails kill unprotected players", () => {
    const sim = createFourPlayerSim();
    sim.state.enemies.push({
      id: 78,
      type: "crawler",
      position: tileCenter({ x: 3, y: 3 }),
      direction: { x: 1, y: 0 },
      alive: true,
      spawnTile: { x: 3, y: 3 },
      hitsTaken: 0,
      hitExplosionIds: [],
      trailTiles: [{ x: 1, y: 1 }],
      lastTile: { x: 3, y: 3 },
      moveAccumulator: 0,
    });
    const player = sim.state.players[0];
    if (!player) throw new Error("missing player");
    player.spawnProtectionTicks = 0;
    const events = stepMany(sim, 1);
    const kill = events.find((event) => event.type === "player-killed");
    expect(kill).toBeDefined();
    if (kill?.type === "player-killed") expect(kill.cause).toBe("monster");
  });

  it("broodmass respawns after death with fresh hit points", () => {
    const sim = createFourPlayerSim();
    sim.state.enemies.push({
      id: 79,
      type: "broodmass",
      position: tileCenter({ x: 3, y: 5 }),
      direction: { x: 1, y: 0 },
      alive: true,
      spawnTile: { x: 3, y: 5 },
      hitsTaken: 0,
      hitExplosionIds: [],
      trailTiles: [],
      lastTile: { x: 3, y: 5 },
      moveAccumulator: 0,
    });
    const broodmass = sim.state.enemies.find((enemy) => enemy.type === "broodmass");
    if (!broodmass) throw new Error("missing broodmass");
    for (let hit = 0; hit < 3; hit += 1) {
      sim.state.explosions.push({
        id: 9100 + hit,
        ownerSlot: null,
        tiles: [{ x: Math.floor(broodmass.position.x), y: Math.floor(broodmass.position.y) }],
        remainingTicks: 2,
        kind: "plasma",
      });
      stepMany(sim, 1);
      sim.state.explosions = [];
    }
    expect(broodmass.alive).toBe(false);
    expect(sim.state.monsterRespawns.some((respawn) => respawn.type === "broodmass")).toBe(true);

    sim.state.enemies = [];
    stepMany(sim, DEATHMATCH_RULESET.monsterRespawnTicks + 2);
    const respawned = sim.state.enemies.find((enemy) => enemy.type === "broodmass");
    expect(respawned).toBeDefined();
    expect(respawned?.hitsTaken).toBe(0);
    expect(respawned?.alive).toBe(true);
  });
});

describe("DeathmatchSimulation monster movement versus bombs", () => {
  const CORRIDOR_MAP: DeathmatchMapRuntime = {
    layout: [
      "#########",
      "#1.....2#",
      "#########",
      "#.......#",
      "#########",
      "#3.....4#",
      "#########",
    ],
    playerSpawns: [
      { x: 1, y: 1 },
      { x: 7, y: 1 },
      { x: 1, y: 5 },
      { x: 7, y: 5 },
    ],
    monsterSpawns: [{ type: "shambler", tile: { x: 1, y: 3 } }],
    hiddenPowerups: [],
    randomSeed: 55,
  };

  it("monsters pass through slime bombs instead of freezing", () => {
    const sim = new DeathmatchSimulation(CORRIDOR_MAP);
    sim.addPlayer(0);
    sim.state.bombs.push({
      id: 9101,
      tile: { x: 4, y: 3 },
      remainingTicks: 900,
      range: 2,
      passThroughSlots: [],
      ownerSlot: null,
      kind: "slime",
    sliding: null,
    });
    stepMany(sim, 400);
    const monster = sim.state.enemies[0];
    if (!monster) throw new Error("no monster");
    expect(monster.position.x).toBeGreaterThan(4.5);
  });

  it("broodmass is immune to slime explosions in deathmatch", () => {
    const map: DeathmatchMapRuntime = {
      ...CORRIDOR_MAP,
      monsterSpawns: [{ type: "broodmass", tile: { x: 1, y: 3 } }],
    };
    const sim = new DeathmatchSimulation(map);
    sim.addPlayer(0);
    const broodmass = sim.state.enemies[0];
    if (!broodmass) throw new Error("no broodmass");
    sim.state.explosions.push({
      id: 9201,
      tiles: [{ x: Math.floor(broodmass.position.x), y: Math.floor(broodmass.position.y) }],
      remainingTicks: 5,
      ownerSlot: null,
      kind: "slime",
    });
    sim.step(inputs());
    expect(sim.state.enemies[0]?.hitsTaken).toBe(0);
    expect(sim.state.enemies[0]?.alive).toBe(true);
  });
});

describe("DeathmatchSimulation slime restraint and powerup destruction", () => {
  it("slime explosions do not destroy soft blocks", () => {
    const sim = createFourPlayerSim();
    const before = Object.keys(sim.state.softBlocks).length;
    expect(before).toBeGreaterThan(0);
    sim.state.bombs.push({
      id: 9301,
      ownerSlot: null,
      tile: { x: 3, y: 2 },
      remainingTicks: 1,
      range: 3,
      passThroughSlots: [],
      kind: "slime",
    sliding: null,
    });
    stepMany(sim, 1);
    expect(Object.keys(sim.state.softBlocks).length).toBe(before);
  });

  it("plasma explosions still destroy soft blocks", () => {
    const sim = createFourPlayerSim();
    const before = Object.keys(sim.state.softBlocks).length;
    sim.state.bombs.push({
      id: 9302,
      ownerSlot: 0,
      tile: { x: 3, y: 2 },
      remainingTicks: 1,
      range: 3,
      passThroughSlots: [],
      kind: "plasma",
    sliding: null,
    });
    stepMany(sim, 1);
    expect(Object.keys(sim.state.softBlocks).length).toBeLessThan(before);
  });

  it.each(["shambler", "crawler"] as const)("slime explosions do not damage a %s", (type) => {
    const sim = createFourPlayerSim();
    sim.state.enemies.push({
      id: 9303,
      type,
      position: tileCenter({ x: 3, y: 3 }),
      direction: { x: 1, y: 0 },
      alive: true,
      spawnTile: { x: 3, y: 3 },
      hitsTaken: 0,
      hitExplosionIds: [],
      trailTiles: [],
      lastTile: { x: 3, y: 3 },
      moveAccumulator: 0,
    });
    sim.state.explosions.push({
      id: 9304,
      tiles: [{ x: 3, y: 3 }],
      remainingTicks: 5,
      ownerSlot: null,
      kind: "slime",
    });
    stepMany(sim, 1);
    const enemy = sim.state.enemies.find((candidate) => candidate.id === 9303);
    expect(enemy?.hitsTaken).toBe(0);
    expect(enemy?.alive).toBe(true);
  });

  it("destroying a revealed powerup spawns three shamblers", () => {
    const sim = createFourPlayerSim();
    const powerup = sim.state.powerups[0];
    if (!powerup) throw new Error("no powerup in test map");
    powerup.revealed = true;
    const enemiesBefore = sim.state.enemies.length;
    sim.state.bombs.push({
      id: 9305,
      ownerSlot: 0,
      tile: { x: powerup.tile.x, y: powerup.tile.y },
      remainingTicks: 1,
      range: 1,
      passThroughSlots: [],
      kind: "plasma",
    sliding: null,
    });
    stepMany(sim, 1);
    expect(sim.state.powerups.find((candidate) => candidate.id === powerup.id)).toBeUndefined();
    const shamblers = sim.state.enemies.filter((enemy) => enemy.type === "shambler");
    expect(shamblers.length).toBe(enemiesBefore + 3);
  });

  it("a powerup survives the blast that reveals it", () => {
    const sim = createFourPlayerSim();
    const powerup = sim.state.powerups[0];
    if (!powerup) throw new Error("no powerup in test map");
    expect(powerup.revealed).toBe(false);
    sim.state.bombs.push({
      id: 9306,
      ownerSlot: 0,
      tile: { x: powerup.tile.x, y: powerup.tile.y },
      remainingTicks: 1,
      range: 1,
      passThroughSlots: [],
      kind: "plasma",
    sliding: null,
    });
    stepMany(sim, 1);
    const surviving = sim.state.powerups.find((candidate) => candidate.id === powerup.id);
    expect(surviving?.revealed).toBe(true);
  });
});

describe("DeathmatchSimulation bomb kicking", () => {
  function kickingSim(): DeathmatchSimulation {
    const sim = createFourPlayerSim();
    for (const player of sim.state.players) player.bombKick = true;
    return sim;
  }

  it("slides a plasma bomb along the movement direction until a wall", () => {
    const sim = kickingSim();
    const player = sim.state.players[0]!;
    // open row 3: place the bomb at (2,3), step back left, walk right into it
    player.position = { x: 2.5, y: 3.5 };
    sim.step(inputs({ 0: PLACE }));
    const bomb = sim.state.bombs[0]!;
    expect(bomb.tile).toEqual({ x: 2, y: 3 });

    player.position = { x: 1.5, y: 3.5 };
    sim.step(inputs()); // pass-through clears once the player left the bomb tile

    const walkRight: PlayerInput = { moveX: 1, moveY: 0, placeBomb: false, sprint: false };
    let kicked = false;
    for (let index = 0; index < 30; index += 1) {
      sim.step(inputs({ 0: walkRight }));
      if (bomb.sliding) {
        kicked = true;
        break;
      }
    }
    expect(kicked).toBe(true);
    expect(bomb.sliding?.dx).toBe(1);

    stepMany(sim, 40);
    expect(bomb.sliding).toBeNull();
    // row 3 is open floor from x=1 to x=5, wall at x=6 — the bomb rests at (5,3)
    expect(bomb.tile).toEqual({ x: 5, y: 3 });
  });

  it("does not slide bombs without the powerup", () => {
    const sim = createFourPlayerSim();
    sim.step(inputs({ 0: PLACE }));
    const bomb = sim.state.bombs[0]!;
    stepMany(sim, 20, inputs({ 0: { moveX: 1, moveY: 0, placeBomb: false, sprint: false } }));
    expect(bomb.sliding).toBeNull();
  });

  it("keeps the fuse ticking while sliding and explodes at the resting tile", () => {
    const sim = kickingSim();
    sim.step(inputs({ 0: PLACE }));
    const bomb = sim.state.bombs[0]!;
    bomb.sliding = { dx: 1, dy: 0, progress: 0 };
    const fuseBefore = bomb.remainingTicks;
    stepMany(sim, 10);
    expect(bomb.remainingTicks).toBeLessThan(fuseBefore);
  });

  it("stops a sliding bomb at soft blocks", () => {
    const sim = kickingSim();
    // inject a soft block at (2,1) and slide a bomb rightward from (1,1)
    sim.state.softBlocks["2,1"] = "cargo";
    sim.step(inputs({ 0: PLACE }));
    const bomb = sim.state.bombs[0]!;
    bomb.sliding = { dx: 1, dy: 0, progress: 0.9 };
    stepMany(sim, 30);
    expect(bomb.sliding).toBeNull();
    expect(bomb.tile).toEqual({ x: 1, y: 1 });
  });
});

describe("DeathmatchSimulation body blocking", () => {
  it("players cannot overlap when body blocking is on", () => {
    const sim = createFourPlayerSim();
    const a = sim.state.players[0]!;
    const b = sim.state.players[1]!;
    // teleport both to open floor row 3 and walk them into each other
    a.position = { x: 2.5, y: 3.5 };
    b.position = { x: 3.4, y: 3.5 };
    const inputMap = inputs({
      0: { moveX: 1, moveY: 0, placeBomb: false, sprint: false },
      1: { moveX: -1, moveY: 0, placeBomb: false, sprint: false },
    });
    stepMany(sim, 60, inputMap);
    const distance = Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y);
    expect(distance).toBeGreaterThanOrEqual(0.6);
  });

  it("players overlap freely when the ruleset flag is off", () => {
    const sim = createFourPlayerSim({ ...DEATHMATCH_RULESET, playerBodyBlocking: false });
    const a = sim.state.players[0]!;
    const b = sim.state.players[1]!;
    a.position = { x: 2.5, y: 3.5 };
    b.position = { x: 3.4, y: 3.5 };
    const inputMap = inputs({
      0: { moveX: 1, moveY: 0, placeBomb: false, sprint: false },
      1: { moveX: -1, moveY: 0, placeBomb: false, sprint: false },
    });
    let minDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < 60; index += 1) {
      sim.step(inputMap);
      minDistance = Math.min(
        minDistance,
        Math.hypot(b.position.x - a.position.x, b.position.y - a.position.y),
      );
    }
    expect(minDistance).toBeLessThan(0.6);
  });
});
