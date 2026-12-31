# Session 1 report — project restart and FPS horror Bomberman foundation

**Date:** 2026-12-21
**Scope:** approved full restart, Baku portable installation, browser-first single-player FPS horror Bomberman foundation, first reactor map, verification and documentation closeout
**Status:** closed

## Result

The old multiplayer/Web3 implementation was removed after explicit user confirmation. The workspace now contains a clean browser-first single-player prototype foundation with a deterministic classic-rules core, one validated molten reactor service deck map, a playable first-person Three.js slice, procedural audio/visual presentation, asset-tooling boundaries, and current project documentation.

Visual evidence from the final headless browser smoke capture is stored at `docs/WorkSession/ses1/reactor-first-slice.png`.

## What was done

### 1. Restart safety and Baku

- Audited Baku as untrusted external content before installation.
- Verified the `baku-0.7.5-windows-x64.zip` SHA-256 against the signed checksum.
- Verified valid Authenticode signatures for `ba.exe`, `ba-daemon.exe`, and `baku.dll`.
- Installed the portable release at `F:\Baku` without running the upstream installer, changing PATH, or using exFAT-incompatible junction setup.
- Smoke-tested `F:/Baku/bin/ba.exe` with no default extensions: reset returned an EEVEE 64×64 session, ping reported Blender `5.3.0`, and shutdown exited cleanly.
- Removed the old implementation without an archive after explicit approval. Harness/settings and restart-staging documents were preserved.

### 2. Documentation and harness

- Promoted the restart concept into `docs/game-design/01-concept.md`.
- Created `docs/technical/architecture.md`, `docs/technical/development-plan.md`, and `docs/technical/baku-integration.md`.
- Preserved audit evidence in `docs/restart/baku-audit-summary.md`.
- Marked `restart-staging/` as a superseded historical snapshot.
- Updated project-specific sections of `AGENTS.md` and `WORKRULES.md` for the single-player browser game, external Baku boundary, exFAT/pnpm constraints, verification commands, and inactive multiplayer/Web3 roles.
- Created live navigation docs: `docs/code-map.md`, `docs/code-index.md`, and `docs/context-cache.md`.

### 3. Workspace scaffold

- Created a pnpm workspace with:
  - `apps/game`
  - `packages/game-core`
  - `packages/maps`
  - `tools/asset-pipeline`
  - `tools/baku-authoring`
- Configured strict TypeScript, ESLint, Vitest and Vite.
- Pinned the package manager to pnpm `11.29.1` and Node engine `>=24.0.0`.
- Configured hoisted/injected workspace packages for the exFAT drive.
- Added `scripts/sync-workspace-packages.mjs` as the owning regeneration step for injected `@bmbdm/game-core` and `@bmbdm/maps` copies.
- Split package emit typecheck configs: `tsconfig.build.json` emits `src`, while package `tsconfig.json` performs strict no-emit checks including tests.

### 4. Deterministic game core

Implemented in `packages/game-core`:

- 30 ticks/second fixed-step simulation;
- continuous circular player/enemy collision against tile blockers;
- classic timed bomb placement;
- pass-through only until the player leaves the bomb tile;
- cardinal blast propagation;
- hard blocks stop blasts without destruction;
- soft blocks stop the same blast after being destroyed;
- immediate bomb chain reactions;
- hidden powerups revealed from destroyed soft blocks;
- bomb-capacity, blast-range and speed powerup effects;
- enemy movement, direction reversal and contact death;
- player blast death;
- deterministic seeded enemy movement;
- hidden exit reveal, hostile-clear unlock, victory on entry;
- exit relock when timeout pressure enemies appear;
- 240-second round timer and pressure crawler spawns;
- simulation events returned by each authoritative step for renderer/HUD/audio synchronization;
- type-narrowed soft-block mapping and no redundant event copy inside mutable state.

### 5. First reactor map

Implemented in `packages/maps`:

- 13×11 `REACTOR_SERVICE_DECK_V0` layout;
- one player spawn;
- three initial enemies;
- three hidden powerups;
- hidden exit under a soft block;
- two pressure-enemy spawn points;
- structural validation for rectangular layout, boundary hardness, spawn/exit placement, hidden powerups, destructible reachability and pressure spawn validity;
- initial-bomb escape validation;
- opened the spawn-side hard-pillar position `(2,2)` so the first bomb has a valid diagonal escape lane;
- integration coverage proving the first bomb can be placed, escaped, and used to destroy the nearby soft block;
- one shared passability traversal for floor-only and soft-open reachability validation.

### 6. Browser first-person slice

Implemented in `apps/game`:

- Vite + TypeScript + Three.js browser app;
- pointer-lock mouse look and WASD movement;
- Space/left mouse bomb placement;
- R restart, including while paused;
- simulation paused while pointer lock is not held;
- fixed-timestep simulation accumulator decoupled from rendering;
- tile-to-world transform at 2 meters per tile and 1.62 meter eye height;
- procedural floor, armored-wall, cargo and organic textures;
- ceilinged reactor corridor geometry;
- flashlight spotlight attached once to the persistent camera;
- molten strips, sparks, fog and colored emergency lighting;
- visible bombs with urgency pulse;
- floor-projected blast-lane preview for armed bombs;
- explosion overlays;
- enemy body/head/eye silhouettes oriented toward their movement direction;
- powerup and exit presentation;
- DOM HUD for time, bombs, blast, speed, lives, hostiles, objective, pause and end states;
- WebAudio reactor ambience, bomb urgency pulses, positional enemy tones, explosion/powerup/exit/death/victory cues and exit-lock cue.

### 7. Asset and Baku boundaries

- Created `tools/asset-pipeline` with a strict asset-inventory CLI shell.
- Created `assets/source/README.md` and `assets/generated/README.md` boundary contracts.
- Created `tools/baku-authoring/README.md` documenting that Baku output is untrusted authored input until validated.
- Did not make Baku a runtime dependency.
- Did not enable Baku farm, worker, relay, mDNS, persistent service, remote publishing, or unreviewed extensions.

## Verification

Exact commands and outcomes:

| Command | Result |
|---|---|
| `pnpm build` | exit 0 |
| `pnpm lint` | exit 0 |
| `pnpm typecheck` | exit 0 |
| `pnpm test` | exit 0 — 3 test files, 19 tests passed |
| Markdown/reference scan | 22 Markdown files scanned, 0 missing local links |
| stale implementation-reference scan | no stale positive references to the removed client/server/shared/Web3 scaffold |
| temporary-artifact scan | no `.tmp-verify` references remain in project docs |
| browser smoke | `http://localhost:5173/` returned HTTP 200 and rendered the first-person scene/HUD |
| headless visual capture | `reactor-first-slice.png` captured at 1600×900 |
| browser performance probe | about 143 fps and 22 MB JS heap in the local preview environment |
| `node tools/asset-pipeline/dist/cli.js assets/generated` | exit 0 — README-only generated tree, `unsupportedFiles: []` |

`pnpm build` emits one non-blocking Vite warning: the production JavaScript chunk is about 576 kB minified (about 146 kB gzip), primarily because Three.js is bundled into the first slice. Bundle splitting/performance budgeting is deferred to a later optimization session.

## Problems encountered

The detailed causal record is in `ses1_problems_and_solutions.md`:

1. exFAT workspace package copies became stale.
2. The first hidden powerup coordinate was not actually under a soft block.
3. The original spawn area made the first bomb inescapable.
4. Timeout pressure initially did not relock a revealed exit.
5. The camera flashlight duplicated on reset.
6. The simulation initially advanced before pointer-lock entry.
7. Package tests were initially outside no-emit typechecking.
8. Restart input initially depended on the paused fixed-step loop.

## Changed and created files

### Root and harness

- `AGENTS.md`
- `WORKRULES.md`
- `package.json`
- `pnpm-lock.yaml`
- `pnpm-workspace.yaml`
- `tsconfig.base.json`
- `eslint.config.mjs`
- `scripts/sync-workspace-packages.mjs`

### Browser game

- `apps/game/index.html`
- `apps/game/package.json`
- `apps/game/tsconfig.json`
- `apps/game/vite.config.ts`
- `apps/game/src/main.ts`
- `apps/game/src/app/create-game-app.ts`
- `apps/game/src/input/pointer-lock-input.ts`
- `apps/game/src/render/procedural-textures.ts`
- `apps/game/src/render/reactor-renderer.ts`
- `apps/game/src/audio/audio-director.ts`
- `apps/game/src/ui/hud.ts`
- `apps/game/src/world/transform.ts`
- `apps/game/src/styles.css`

### Game core

- `packages/game-core/package.json`
- `packages/game-core/tsconfig.json`
- `packages/game-core/tsconfig.build.json`
- `packages/game-core/src/grid/types.ts`
- `packages/game-core/src/grid/grid.ts`
- `packages/game-core/src/rules/ruleset.ts`
- `packages/game-core/src/sim/rng.ts`
- `packages/game-core/src/sim/simulation.ts`
- `packages/game-core/src/index.ts`
- `packages/game-core/test/simulation.test.ts`

### Maps

- `packages/maps/package.json`
- `packages/maps/tsconfig.json`
- `packages/maps/tsconfig.build.json`
- `packages/maps/vitest.config.ts`
- `packages/maps/src/schema.ts`
- `packages/maps/src/reactor-service-deck.ts`
- `packages/maps/src/index.ts`
- `packages/maps/test/reactor-service-deck.test.ts`

### Asset tooling

- `tools/asset-pipeline/package.json`
- `tools/asset-pipeline/tsconfig.json`
- `tools/asset-pipeline/tsconfig.build.json`
- `tools/asset-pipeline/src/asset-report.ts`
- `tools/asset-pipeline/src/cli.ts`
- `tools/asset-pipeline/src/index.ts`
- `tools/asset-pipeline/test/asset-report.test.ts`
- `tools/baku-authoring/README.md`
- `assets/source/README.md`
- `assets/generated/README.md`

### Documentation and session record

- `docs/game-design/01-concept.md`
- `docs/technical/architecture.md`
- `docs/technical/development-plan.md`
- `docs/technical/baku-integration.md`
- `docs/restart/baku-audit-summary.md`
- `docs/code-map.md`
- `docs/code-index.md`
- `docs/context-cache.md`
- `docs/WorkSession/ses1/megaplan.md`
- `docs/WorkSession/ses1/ses1_overview.md`
- `docs/WorkSession/ses1/ses1_changes_list.md`
- `docs/WorkSession/ses1/ses1_problems_and_solutions.md`
- `docs/WorkSession/ses1/ses1_report.md`
- `docs/WorkSession/ses1/reactor-first-slice.png`
- `docs/WorkSession/ses_summary.md`
- `restart-staging/README.md` and the preserved staging documents it indexes

## Explicit non-goals preserved

Not implemented in this session:

- multiplayer, backend, database, persistence, account system or Web3;
- native executable packaging;
- final production art or Baku-generated assets;
- minimap, helmet/wrist schematic, input remapping or accessibility settings;
- advanced enemy behaviors;
- bomb kicking/punching/throwing;
- classic exit/powerup blast penalties;
- gameplay balancing beyond foundational rules constants.

## Recommended next session

1. Have the user play the browser slice and judge movement feel, darkness, blast readability, audio and difficulty.
2. Tune first-person bomb readability before adding final art.
3. Decide whether diegetic blast projection is sufficient or a helmet/wrist schematic is needed.
4. Decide whether to implement classic exit/powerup blast penalties.
5. Only after gameplay readability is accepted, begin Baku-authored replacement assets in `tools/baku-authoring/`.
