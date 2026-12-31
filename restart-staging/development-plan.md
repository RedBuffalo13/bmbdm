# Development plan — FPS horror Bomberman vertical slice

**Status:** draft v0.1 · 2026-12-21
**Scope:** from safe restart to one playable browser single-player molten-reactor map

## Phase 0 — Safe restart and tooling gate

1. Finish read-only Baku security audit for the exact install candidate.
2. Confirm exact deletion scope with the user.
3. Preserve harness/settings and these restart-staging documents.
4. Remove old implementation and old design/session documentation.
5. Promote restart documents into the clean project.
6. Install Baku only if the audit verdict permits it, using the least-privileged installation path available.
7. Create the new workspace scaffold and documentation/session structure.

Gate: no old gameplay/server/Web3 implementation remains; harness/settings survive; Baku installation status and security constraints are recorded.

## Phase 1 — Rules-first playable core

Implement `packages/game-core` before visual polish:

- grid model and map loading;
- player logical movement collision;
- bomb placement/fuse/range;
- cardinal blast propagation;
- hard/soft block behavior;
- chain reactions;
- powerups;
- enemy contact/death;
- exit reveal/unlock/completion;
- timer and defeat/victory states.

Write deterministic unit tests for the classic-rule edge cases first. The output can initially be text/ASCII or a minimal debug renderer.

Gate: core rules pass tests without any Three.js/browser dependency.

## Phase 2 — First-person controller and blockout

Implement the minimum browser shell:

- Vite/TypeScript/Three.js app;
- pointer lock;
- capsule collision against grid blocks/bombs;
- first-person camera tuning;
- input mapping;
- fixed-step core simulation integration;
- simple HUD for bombs, range, speed, timer, lives and objective.

Build the reactor service deck as graybox geometry: floor, hard walls/pillars, soft cargo blocks, exit, player spawn, enemy spawn, simple light probes.

Gate: a player can complete and fail the full loop in browser with placeholder visuals.

## Phase 3 — Gameplay readability pass

Before horror art, prove that first-person Bomberman is legible:

- bomb fuse pulse and blast-lane floor projection;
- distinct destructible vs indestructible silhouettes;
- enemy audio/visual approach cues;
- chain reaction readability;
- powerup pickup feedback;
- death/victory/restart flow;
- accessibility toggles for reduced flash/shake and brighter danger lanes.

Gate: test play can reason about bomb danger without relying on a top-down camera.

## Phase 4 — Molten reactor art direction blockout

Use simple materials before final generated assets:

- molten reactor channels and heat glow;
- emergency lighting zones;
- cargo lane composition;
- organic blockage treatment;
- maintenance exit identity;
- reactor ambience loop and critical gameplay sounds.

Gate: the map reads as a molten reactor service deck while preserving gameplay clarity.

## Phase 5 — Baku asset-authoring pipeline

Use Baku/Blender offline to author modular asset sources:

- floor/wall/ribbed hull modules;
- fixed pillar/reactor machinery modules;
- destructible cargo variants;
- organic soft-block variants;
- plasma charge/bomb prop;
- exit hatch/airlock;
- optional enemy proxy/base meshes.

Export reproducible GLB/source texture assets, validate them through the asset pipeline, then replace graybox objects.

Gate: generated runtime assets load in browser, fit budgets, and can be regenerated without manual edits.

## Phase 6 — Horror-realism polish

Only after the loop and readability work:

- baked/controlled lighting strategy;
- volumetric haze/steam/sparks within budget;
- plasma explosion shader/effect pooling;
- heat distortion or reactor flicker where affordable;
- spatial audio mix;
- enemy visual pass;
- camera impact feedback with comfort toggles.

Gate: horror mood improved without reducing rule readability or interactive performance.

## Phase 7 — Vertical-slice hardening

- deterministic regression tests for core rules;
- browser smoke test;
- performance measurement on target hardware;
- asset-size audit;
- input/remap/accessibility pass;
- restart flow polish;
- closeout documentation and next-step decision.

Gate: the user can play the small map end-to-end locally in browser and evaluate whether the concept is fun before considering exe packaging, more maps, or multiplayer.

## Dependency/ordering rule

Do not start final art generation before Phase 3. If bomb danger is unreadable in first person, no amount of horror-realism polish will fix the game.

## Open design decisions to resolve during implementation

1. Exact tile size in meters and player capsule dimensions.
2. Whether Shift means sprint, careful walk, or is absent in the first feel test.
3. Whether the wrist/helmet schematic is needed after readability testing.
4. Exact timeout pressure behavior if classic timer pressure feels unfair in first person.
5. Whether enemies remain grid-decision-based or get continuous flocking/wander presentation.
6. Whether limited lives are surfaced as multiple lives or quick restart in the prototype shell.
