import { describe, expect, it } from "vitest";
import {
  REACTOR_DEATHMATCH_ARENA_V0,
  REACTOR_SERVICE_DECK_V0,
  randomizeDeathmatchArenaPopulation,
  randomizeReactorMapPopulation,
  validateMapDefinition,
  validateDeathmatchArenaDefinition,
} from "../src/index.js";

function sortedTypes(spawns: readonly { type: string }[]): string[] {
  return spawns.map((spawn) => spawn.type).sort();
}

describe("randomizeReactorMapPopulation", () => {
  it("is deterministic for the same seed", () => {
    const first = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, 12345);
    const second = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, 12345);
    expect(first.enemySpawns).toEqual(second.enemySpawns);
    expect(first.hiddenPowerups).toEqual(second.hiddenPowerups);
    expect(first.pressureSpawns).toEqual(second.pressureSpawns);
  });

  it("produces valid maps across many seeds", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, seed * 7919);
      expect(validateMapDefinition(randomized)).toEqual([]);
    }
  });

  it("preserves counts and type multisets", () => {
    const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, 777);
    expect(randomized.enemySpawns).toHaveLength(REACTOR_SERVICE_DECK_V0.enemySpawns.length);
    expect(randomized.hiddenPowerups).toHaveLength(REACTOR_SERVICE_DECK_V0.hiddenPowerups.length);
    expect(randomized.pressureSpawns).toHaveLength(REACTOR_SERVICE_DECK_V0.pressureSpawns.length);
    expect(sortedTypes(randomized.enemySpawns)).toEqual(sortedTypes(REACTOR_SERVICE_DECK_V0.enemySpawns));
    expect(sortedTypes(randomized.hiddenPowerups)).toEqual(sortedTypes(REACTOR_SERVICE_DECK_V0.hiddenPowerups));
  });

  it("varies placement across seeds", () => {
    const signatures = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, seed * 31337);
      signatures.add(JSON.stringify(randomized.enemySpawns) + JSON.stringify(randomized.hiddenPowerups));
    }
    expect(signatures.size).toBeGreaterThan(9);
  });

  it("keeps enemies away from the player spawn", () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, seed * 101);
      for (const spawn of randomized.enemySpawns) {
        const distance =
          Math.abs(spawn.tile.x - REACTOR_SERVICE_DECK_V0.playerSpawn.x) +
          Math.abs(spawn.tile.y - REACTOR_SERVICE_DECK_V0.playerSpawn.y);
        expect(distance).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("never places a powerup on the exit tile", () => {
    for (let seed = 1; seed <= 15; seed += 1) {
      const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, seed * 55);
      for (const powerup of randomized.hiddenPowerups) {
        expect(powerup.tile).not.toEqual(randomized.exitTile);
      }
    }
  });

  it("re-scatters the soft-block layout across seeds", () => {
    const signatures = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, seed * 271);
      signatures.add(randomized.layout.join(""));
    }
    expect(signatures.size).toBeGreaterThan(9);
  });

  it("preserves the soft-block multiset and hard tiles", () => {
    const countChars = (layout: readonly string[], char: string) =>
      layout.join("").split("").filter((c) => c === char).length;
    for (let seed = 1; seed <= 10; seed += 1) {
      const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, seed * 89);
      expect(countChars(randomized.layout, "c")).toBe(countChars(REACTOR_SERVICE_DECK_V0.layout, "c"));
      expect(countChars(randomized.layout, "o")).toBe(countChars(REACTOR_SERVICE_DECK_V0.layout, "o"));
      for (let y = 0; y < randomized.layout.length; y += 1) {
        for (let x = 0; x < (randomized.layout[y]?.length ?? 0); x += 1) {
          const original = REACTOR_SERVICE_DECK_V0.layout[y]?.charAt(x);
          if (original === "#") expect(randomized.layout[y]?.charAt(x)).toBe("#");
        }
      }
    }
  });

  it("keeps the player spawn safety zone clear of soft blocks", () => {
    const spawn = REACTOR_SERVICE_DECK_V0.playerSpawn;
    for (let seed = 1; seed <= 10; seed += 1) {
      const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, seed * 41);
      for (let y = 0; y < randomized.layout.length; y += 1) {
        for (let x = 0; x < (randomized.layout[y]?.length ?? 0); x += 1) {
          const distance = Math.abs(x - spawn.x) + Math.abs(y - spawn.y);
          if (distance <= 2) {
            const char = randomized.layout[y]?.charAt(x);
            expect(char === "c" || char === "o").toBe(false);
          }
        }
      }
    }
  });

  it("moves the exit across seeds while keeping it under a soft block", () => {
    const exitPositions = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const randomized = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, seed * 131);
      exitPositions.add(`${randomized.exitTile.x},${randomized.exitTile.y}`);
      const char = randomized.layout[randomized.exitTile.y]?.charAt(randomized.exitTile.x);
      expect(char === "c" || char === "o").toBe(true);
    }
    expect(exitPositions.size).toBeGreaterThan(4);
  });
});

describe("randomizeDeathmatchArenaPopulation", () => {
  it("is deterministic for the same seed", () => {
    const first = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, 999);
    const second = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, 999);
    expect(first.monsterSpawns).toEqual(second.monsterSpawns);
    expect(first.hiddenPowerups).toEqual(second.hiddenPowerups);
  });

  it("produces valid arenas across many seeds", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, seed * 104729);
      expect(validateDeathmatchArenaDefinition(randomized)).toEqual([]);
    }
  });

  it("preserves counts and type multisets", () => {
    const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, 4242);
    expect(randomized.monsterSpawns).toHaveLength(REACTOR_DEATHMATCH_ARENA_V0.monsterSpawns.length);
    expect(randomized.hiddenPowerups).toHaveLength(REACTOR_DEATHMATCH_ARENA_V0.hiddenPowerups.length);
    expect(sortedTypes(randomized.monsterSpawns)).toEqual(sortedTypes(REACTOR_DEATHMATCH_ARENA_V0.monsterSpawns));
  });

  it("varies placement across seeds", () => {
    const signatures = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, seed * 613);
      signatures.add(JSON.stringify(randomized.monsterSpawns) + JSON.stringify(randomized.hiddenPowerups));
    }
    expect(signatures.size).toBeGreaterThan(9);
  });
});

describe("deathmatch symmetric fairness", () => {
  const mirrorX = (x: number) => 25 - x;
  const mirrorY = (y: number) => 21 - y;

  it("produces mirror-symmetric layouts across seeds", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, seed * 887);
      for (let y = 1; y <= 20; y += 1) {
        for (let x = 1; x <= 24; x += 1) {
          const char = randomized.layout[y]?.charAt(x) ?? "";
          if (char >= "1" && char <= "4") continue;
          expect(randomized.layout[y]?.charAt(mirrorX(x))).toBe(char);
          expect(randomized.layout[mirrorY(y)]?.charAt(x)).toBe(char);
        }
      }
    }
  });

  it("varies the soft-block layout itself across seeds", () => {
    const signatures = new Set<string>();
    for (let seed = 1; seed <= 8; seed += 1) {
      const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, seed * 331);
      signatures.add(randomized.layout.join(""));
    }
    expect(signatures.size).toBeGreaterThan(6);
    expect(signatures.has(REACTOR_DEATHMATCH_ARENA_V0.layout.join(""))).toBe(false);
  });

  it("mirrors powerup orbits with identical types", () => {
    const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, 5150);
    for (const powerup of randomized.hiddenPowerups) {
      const orbit = [
        { x: mirrorX(powerup.tile.x), y: powerup.tile.y },
        { x: powerup.tile.x, y: mirrorY(powerup.tile.y) },
        { x: mirrorX(powerup.tile.x), y: mirrorY(powerup.tile.y) },
      ];
      for (const position of orbit) {
        const match = randomized.hiddenPowerups.find(
          (candidate) => candidate.tile.x === position.x && candidate.tile.y === position.y,
        );
        expect(match?.type).toBe(powerup.type);
      }
    }
  });

  it("mirrors monster orbits with identical types", () => {
    const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, 777);
    for (const monster of randomized.monsterSpawns) {
      if (monster.type === "broodmass") continue;
      const mirrored = randomized.monsterSpawns.find(
        (candidate) =>
          candidate.tile.x === mirrorX(monster.tile.x) && candidate.tile.y === monster.tile.y,
      );
      expect(mirrored?.type).toBe(monster.type);
    }
  });

  it("places exactly one broodmass on open floor far from player spawns", () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, seed * 131);
      const broodmasses = randomized.monsterSpawns.filter((spawn) => spawn.type === "broodmass");
      expect(broodmasses).toHaveLength(1);
      const broodmass = broodmasses[0];
      if (!broodmass) throw new Error("missing broodmass");
      const row = randomized.layout[broodmass.tile.y] ?? "";
      expect(row.charAt(broodmass.tile.x)).not.toBe("#");
      for (const spawn of randomized.playerSpawns) {
        const distance = Math.abs(broodmass.tile.x - spawn.x) + Math.abs(broodmass.tile.y - spawn.y);
        expect(distance).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it("keeps the 4/4/1 monster composition under randomization", () => {
    const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, 555);
    const counts = new Map<string, number>();
    for (const monster of randomized.monsterSpawns) {
      counts.set(monster.type, (counts.get(monster.type) ?? 0) + 1);
    }
    expect(counts.get("shambler")).toBe(4);
    expect(counts.get("crawler")).toBe(4);
    expect(counts.get("broodmass")).toBe(1);
  });

  it("keeps soft blocks out of every spawn safety zone", () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const randomized = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, seed * 109);
      for (const spawn of randomized.playerSpawns) {
        for (let dy = -2; dy <= 2; dy += 1) {
          for (let dx = -2; dx <= 2; dx += 1) {
            if (Math.abs(dx) + Math.abs(dy) > 2) continue;
            const x = spawn.x + dx;
            const y = spawn.y + dy;
            const char = randomized.layout[y]?.charAt(x) ?? "#";
            expect(char === "c" || char === "o").toBe(false);
          }
        }
      }
    }
  });
});

describe("spawn roamability", () => {
  function openNeighborCount(layout: readonly string[], tile: { x: number; y: number }): number {
    const at = (x: number, y: number) => layout[y]?.charAt(x) ?? "#";
    const neighbors: readonly (readonly [number, number])[] = [
      [tile.x + 1, tile.y],
      [tile.x - 1, tile.y],
      [tile.x, tile.y + 1],
      [tile.x, tile.y - 1],
    ];
    return neighbors.filter(([x, y]) => {
      const char = at(x, y);
      return char !== "#" && char !== "c" && char !== "o";
    }).length;
  }

  it("every solo enemy spawn has at least one open neighbor across seeds", () => {
    for (const seed of [1, 42, 999, 31337, 123456]) {
      const map = randomizeReactorMapPopulation(REACTOR_SERVICE_DECK_V0, seed);
      for (const spawn of [...map.enemySpawns, ...map.pressureSpawns]) {
        expect(openNeighborCount(map.layout, spawn.tile)).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("every deathmatch monster spawn has at least one open neighbor across seeds", () => {
    for (const seed of [1, 42, 999, 31337, 123456]) {
      const arena = randomizeDeathmatchArenaPopulation(REACTOR_DEATHMATCH_ARENA_V0, seed);
      for (const spawn of arena.monsterSpawns) {
        expect(openNeighborCount(arena.layout, spawn.tile)).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
