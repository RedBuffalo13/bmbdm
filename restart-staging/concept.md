# Working title: MELTDOWN: Service Deck

**Status:** draft concept v0.1 · 2026-12-21
**Scope:** browser-first single-player first-person horror Bomberman vertical slice

## High concept

A lone emergency engineer is trapped inside a spaceship reactor service deck after a catastrophic meltdown. The deck is a compact grid of cargo lanes, maintenance pillars, sealed bulkheads and reactor channels. Something organic has entered through the damaged cargo sections. The player uses industrial plasma charges to clear destructible blockages, destroy mutated crew-like creatures, uncover the maintenance exit and escape.

The game keeps the logical clarity of classic Bomberman while presenting it as claustrophobic first-person horror realism. The grid is not a camera abstraction: it is built into the ship architecture through floor plates, wall ribs, cargo lanes and hazard markings.

## Why first person can work here

Classic Bomberman depends on predicting cross-shaped blast rays. A first-person camera removes the natural top-down overview, so the prototype must replace that information diegetically:

- bombs emit accelerating light/audio pulses;
- armed bombs project short-lived floor markers along their exact blast lanes;
- scorched or glowing floor strips reinforce cardinal directions;
- blast timing is readable through spatial audio and light rhythm;
- corridors are wide enough to see danger lanes without constant camera snapping;
- a small wrist/helmet schematic may be used as a temporary accessibility/readability aid, but the goal is not a full top-down minimap.

The prototype succeeds only if the player can reason about bombs without feeling that the camera hides critical information.

## Visual direction

**Horror realism through environment, lighting and sound**, not photorealistic character complexity:

- dark industrial metal, scorched paint, scorched cargo labels, heat discoloration;
- molten reactor channels as the strongest light source;
- emergency lamps, failing fluorescent strips, sparks, steam and volumetric haze;
- organic alien growth intruding into clean ship geometry;
- restrained bloom around plasma/reactor emission;
- long shadows and darkness used for mood, but never so much that bomb lanes become unreadable.

The first map is the **molten reactor service deck**:

- outer armored hull boundary;
- fixed structural pillars and reactor machinery as indestructible blocks;
- destructible cargo containers and organic blockage variants as soft blocks;
- green/blue plasma charge effects reserved for player bombs;
- orange/white reactor heat as environmental danger lighting, visually distinct from bomb blast warnings;
- maintenance airlock as the exit fantasy.

## Classic rules contract for the vertical slice

The first implementation uses the recognizable classic Bomberman rules rather than inventing a new hybrid:

1. The arena is a logical rectangular tile grid.
2. Hard blocks are indestructible and stop blast rays.
3. Soft blocks block movement until destroyed by a blast.
4. A blast ray travels in the four cardinal directions from the bomb.
5. A ray stops before a hard block.
6. A ray destroys the first soft block it reaches and does not continue past it in the same explosion.
7. Bombs have a timed fuse.
8. A bomb caught in a blast detonates immediately as a chain reaction.
9. The player initially carries one active bomb with blast range two.
10. Powerups hidden under selected soft blocks increase bomb capacity, blast range or movement speed.
11. Enemies kill the player on contact.
12. The player dies when caught in any active blast.
13. The exit is hidden under one soft block; after all enemies are destroyed, the player can enter it and finish the map.
14. The round has a timer. Timeout behavior for the first slice is a compact classic-inspired pressure event rather than a new system: additional enemies appear and the round can no longer end in victory until they are also destroyed.
15. The player has limited lives in the rules model; the prototype may restart quickly instead of emphasizing a menu-driven lives loop.

These rules are subject to one deliberate ergonomic adaptation: the player may walk out of a bomb tile immediately after placement, but cannot re-enter that tile once the bomb becomes solid.

## First-person adaptation constraints

- Movement is continuous first-person movement with capsule collision, while bombs and destruction remain tile-authoritative.
- Bomb placement snaps to the tile under the player's logical center.
- Enemy movement can be continuous visually, but decisions/collisions must remain explainable in tile terms.
- The player must be able to tell destructible cargo/organic blockages from fixed reactor/hull geometry by silhouette and material, not color alone.
- Horror pacing must not turn enemy contact into unfair unseen instant death: enemies need audio signatures, movement noise, and readable approach behavior.

## Player verbs for the first slice

| Input | Verb |
|---|---|
| WASD | move |
| mouse | look |
| Shift | careful/fast movement, exact tuning after feel tests |
| Space or left mouse | place armed plasma charge |
| E | interact with exit/inspect simple object |
| Esc | release pointer lock / pause shell |

No multiplayer, accounts, Web3, inventory, crafting, weapons besides charges, skill tree, or meta progression.

## Enemies for the first slice

Two enemy archetypes are enough:

1. **Shambler** — slow deterministic patrol along corridor directions; tests basic avoidance and bomb trapping.
2. **Crawler** — slightly faster, changes direction at intersections; creates pressure without requiring complex AI.

Both die to blast exposure and kill on contact. Visuals can remain blockout/proxy until the core loop is proven.

## Success criteria for the vertical slice

- The player can complete one small molten-reactor map alone in browser.
- Core classic rules are deterministic and unit-tested independently of rendering.
- Bomb timing/range/chain interactions are readable in first person.
- The map takes roughly 3–7 minutes to complete.
- The scene runs at a stable interactive frame rate on the target desktop browser before final art polish.
- Baku/Blender-generated modular assets can be exported and reused without hand-editing generated runtime outputs.

## Explicit non-goals for now

- multiplayer/server authority;
- exe/native packaging;
- photorealistic humans or complex animation;
- procedural infinite maps;
- crafting, loot economy, NFT/Web3, persistence backend;
- full menu/save system;
- advanced monster AI or stealth simulation.
