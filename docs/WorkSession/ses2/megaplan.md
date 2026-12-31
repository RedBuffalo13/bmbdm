# Session 2 megaplan — multiplayer DeathMatch and player-suit models

**Date:** 2026-12-21
**Scope:** implementation plan for authoritative 1–4 player DeathMatch, 4×-area arena, player respawn/frags, respawning monsters, colored suit presentation and first asset-model pipeline work

## Phase D — rules and architecture baseline

- [x] Write `docs/game-design/02-multiplayer-deathmatch.md` with confirmed rules, scoring, respawn, monster respawn, tie behavior, spawn protection and open balance constants.
- [x] Write `docs/technical/multiplayer-architecture.md` with authoritative server, wire protocol, client sync, room lifecycle, internet-hosting boundary and non-goals.
- [x] Update `docs/context-cache.md` at session start and keep it current during implementation.
- [x] Update harness/project facts only after the multiplayer boundary is actually implemented.

## Phase C — DeathMatch core and arena

- [x] Preserve the existing single-player simulation and tests unchanged as the solo regression baseline.
- [x] Add a renderer-independent `DeathmatchSimulation` in `packages/game-core` for 1–4 players.
- [x] Implement player states: position, alive/respawn timer, spawn protection, suit color slot, bomb capacity/range/speed, frag count, deaths.
- [x] Implement bomb ownership and per-owner pass-through/solidification.
- [x] Implement player-kill frag attribution; self/monster kills award no frag.
- [x] Implement full player respawn until round timer end.
- [x] Implement monster respawning hazards.
- [x] Implement end-of-timer ranking: highest player-kill frags wins; ties are draws.
- [x] Add deterministic tests for frag attribution, self-kill exclusion, respawn, spawn protection, monster respawn, timer winner and tie/draw behavior.
- [x] Add `reactor-deathmatch-arena` map at approximately 26×22 tiles with four distinct spawn zones, destructible cargo/organic blocks, powerups and multiple monster spawn points.
- [x] Extend map validation where multiplayer-specific rules require it.

## Phase N — network protocol, server and client sync

- [x] Add `packages/net-protocol` for versioned wire messages, player color slots, snapshot/input/event contracts and server configuration constants.
- [x] Add `apps/server` as a Node.js authoritative WebSocket server using a small explicit dependency surface.
- [x] Implement join/leave, 1–4 player capacity, input acceptance, fixed-tick simulation, snapshot broadcast, event broadcast and health endpoint.
- [x] Keep the server deployment-ready: configurable host/port, no secrets, no local-only assumptions in protocol shape.
- [x] Add server smoke tests or integration tests through the real WebSocket entry path where practical.
- [x] Extend `apps/game` with a minimal solo/multiplayer entry flow: solo remains available; multiplayer accepts server URL and player name.
- [x] Send client inputs at a fixed cadence; render authoritative snapshots with interpolation.
- [x] Implement simple local movement prediction/reconciliation only if it does not weaken authoritative correctness; otherwise document latency as a known first-slice limitation.
- [x] Render remote players, remote bombs/blast lanes, frag scoreboard, round timer, respawn state and end-of-round results.

## Phase M — player-suit model presentation

- [x] Create a reusable player-suit model builder in the renderer: white armored suit, dark reflective visor, helmet/torso/limb silhouette, color stripes/accent lights by player slot.
- [x] Use the model for remote players first.
- [x] Render a first-person-compatible local body without head/helmet clipping so the player can look down and see their suit.
- [x] Add suit-color assignment for four slots and scoreboard/name color consistency.
- [x] Verify silhouettes and color readability in the reactor lighting.

## Phase A — Baku/model asset pipeline start

- [x] Create a repeatable Baku authoring script/source layout for a low-poly player-suit GLB matching the procedural silhouette.
- [x] Attempt an offline Baku export into `assets/generated/` without making Baku a runtime dependency.
- [x] Validate generated output through `tools/asset-pipeline` if an export is produced.
- [x] If Baku export cost becomes too high for this session, keep procedural models as the playable baseline and record the exact blocker.

## Phase V — verification and closeout

- [x] Run `pnpm build`, `pnpm lint`, `pnpm typecheck`, and `pnpm test`.
- [x] Run server/client smoke verification locally.
- [x] Run docs/reference checks and remove temporary files.
- [x] Update `docs/code-map.md`, `docs/code-index.md`, `docs/context-cache.md` in the same iterations as implementation changes.
- [x] Close `ses2_report.md` and append the session to `docs/WorkSession/ses_summary.md`.

## File plan

| Path | Action |
|---|---|
| `docs/game-design/02-multiplayer-deathmatch.md` | create confirmed DeathMatch rules baseline |
| `docs/technical/multiplayer-architecture.md` | create network architecture baseline |
| `packages/game-core/src/sim/deathmatch-simulation.ts` | create multiplayer rules simulation |
| `packages/game-core/test/deathmatch-simulation.test.ts` | create multiplayer regression tests |
| `packages/maps/src/reactor-deathmatch-arena.ts` | create 26×22 arena data |
| `packages/maps/test/reactor-deathmatch-arena.test.ts` | validate arena data/rules |
| `packages/net-protocol/**` | create wire protocol package |
| `apps/server/**` | create authoritative server app |
| `apps/game/src/net/**` | create browser networking client |
| `apps/game/src/render/player-suit*.ts` | create suit model builder/sync |
| `tools/baku-authoring/**` | create repeatable player-suit authoring inputs |
| `assets/source/**`, `assets/generated/**` | store validated source/generated assets when produced |

## Acceptance gates

- Existing single-player mode still builds and passes its regression tests.
- DeathMatch rules are deterministic and server-independent.
- Server simulation is authoritative; clients never decide deaths, frags, respawns or monster respawns locally.
- A 1–4 player room supports full respawn until timer end and computes winner by player-kill frags.
- Monsters remain hazards and respawn under server control.
- Remote players are visually distinct by suit accent/helmet color.
- Internet hosting is not falsely claimed as deployed; the correct statement is deployment-ready server architecture verified locally.
- No Web3, database, account system or persistence is introduced.
