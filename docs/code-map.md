# Code map

**Status:** live map v5.1 · 2027-01-02
**Scope:** current browser-first FPS horror Bomberman workspace, including solo mode, authoritative multiplayer DeathMatch, keyboard/gamepad/touch input with sprint, randomized map population and symmetric arena layouts, monster attack mechanics, scripted public deployment and the Baku player-suit/reactor-props/reactor-creatures pipelines

## Root workspace

| Path | Purpose | Notes |
|---|---|---|
| `package.json` | root scripts, package manager, shared dev dependencies | `pnpm dev` starts the game; `pnpm dev:server` starts the DeathMatch server; checks are `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`; `pnpm deploy` assembles the deployment archive and uploads it to the public server |
| `pnpm-workspace.yaml` | workspace package globs and exFAT-compatible pnpm mode | hoisted linker plus injected workspace packages |
| `tsconfig.base.json` | shared strict TypeScript configuration | ES2022, bundler resolution, strict indexed access |
| `eslint.config.mjs` | lint boundary | ignores generated, protected, staging and harness directories |
| `scripts/sync-workspace-packages.mjs` | refreshes injected workspace package copies | owning regeneration step for `node_modules/@bmbdm/*`; generated copies are never hand-edited |
| `scripts/package-deployment.mjs` | assembles compiled server, workspace runtime dependencies, `ws`, static client files and precompressed gzip siblings into `tmp/deploy/bmbdm-deploy.tar.gz` | requires a prior production build |
| `scripts/deploy-upload.py` | uploads the deployment archive over SFTP with pinned host key, retries, SHA-256 verification, timestamped backup, systemd restart and health wait | reads `docs/creds/server.cred` without printing; requires paramiko in system Python |
| `AGENTS.md` | standing operating rules and project facts | project specifics must stay aligned with the implemented solo/multiplayer workspace |
| `WORKRULES.md` | mandatory working rules for files, docs, security, verification and Baku | Rules 6–7 govern docs freshness |

## Browser game — `apps/game`

| Path | Purpose | Depends on |
|---|---|---|
| `apps/game/src/main.ts` | browser entry point | `createGameApp` |
| `apps/game/src/app/create-game-app.ts` | menu and mode dispatcher for solo/DeathMatch; modes load via dynamic import with post-paint prefetch (initial bundle 25kB vs 743kB monolith) | net-protocol constants, solo/DeathMatch modes (lazy) |
| `apps/game/src/app/perf-monitor.ts` | rolling frame-time statistics window (fps avg/1% low, frame ms) feeding the perf overlay, debug handle and deathmatch perf-reports | none |
| `apps/game/src/app/perf-overlay.ts` | F3-toggled fixed-position performance readout shown in `?debug=1` sessions | perf-monitor stats |
| `apps/game/src/app/debug-handle.ts` | exposes camera/state/perf control on `window.__bmbdm` for headless smoke tests, gated behind `?debug=1` | none |
| `apps/game/src/app/solo-mode.ts` | local fixed-step solo simulation loop plus reactor-prop preload/fallback handoff | game-core, maps, input, renderer, HUD, audio |
| `apps/game/src/app/deathmatch-mode.ts` | multiplayer connection, input cadence, prediction/interpolation, rendering and HUD loop plus suit/reactor-prop preload/fallback handoff | net client, maps, renderer, HUD, audio |
| `apps/game/src/input/input-source.ts` | `InputSource`/`InputFrame`/`InputKind` abstraction and shared movement rotation | none |
| `apps/game/src/input/pointer-lock-input.ts` | keyboard/mouse InputSource: WASD, pointer lock, Shift sprint, bomb sampling, restart queue | DOM Pointer Lock API |
| `apps/game/src/input/gamepad-input.ts` | gamepad InputSource: sticks, LB/L3 sprint, A/RT bomb, Start restart, deadzone handling | Gamepad API |
| `apps/game/src/input/touch-input.ts` | touch InputSource: floating virtual stick, look drag, BOMB/restart buttons, stick-edge sprint | DOM touch events |
| `apps/game/src/input/create-input-source.ts` | input-kind factory plus mobile default detection | input implementations |
| `apps/game/src/net/deathmatch-socket.ts` | browser WebSocket protocol client with auto-reconnect: per-room token in `localStorage`, rotated on welcome, replayed in hello | net-protocol, DOM WebSocket |
| `apps/game/src/net/chat-socket.ts` | browser chat WebSocket client for the app-level `/chat` channel with scope switching | net-protocol chat types, DOM WebSocket |
| `apps/game/src/net/snapshot-interpolator.ts` | interpolation of remote players/monsters between authoritative snapshots | net-protocol state types |
| `apps/game/src/net/local-motion-predictor.ts` | presentation-only local movement prediction/reconciliation smoothing | game-core grid movement/collision helpers |
| `apps/game/src/render/reactor-renderer.ts` | Three.js reactor scene, first-person camera, instanced hard blocks and soft-block prop buckets, wall rib/panel module overlay, owned fallback geometry, bomb/blast/enemy (skinned-mixer corpses)/powerup (GLB props with fallback)/exit-hatch (GLB with state lamps) presentation, slime-trail/slime-bomb/slime-explosion fluorescent presentation, reactor-prop/creature, phase-aware player-suit synchronization and local first-person visual suit offset | Three.js, game-core grid helpers, procedural textures |
| `apps/game/src/render/player-suit-model.ts` | jointed procedural fallback player-suit builder and shared procedural locomotion/idle animation contract | Three.js |
| `apps/game/src/render/player-suit-glb.ts` | skinned GLB suit loader, bone/material validation, SkeletonUtils instantiation, shared immutable geometry, per-instance materials/skeleton unification and per-slot recoloring | Three.js GLTFLoader |
| `apps/game/src/render/reactor-props-glb.ts` | GLB reactor-prop loader/factory, contract validation, shared-template geometry ownership, material overrides and per-part block extraction for instanced rendering | Three.js GLTFLoader |
| `apps/game/src/render/reactor-creatures-glb.ts` | GLB creature loader/factory, contract validation, SkeletonUtils instancing, per-instance AnimationMixer with idle/move/death state machine and move-rate scaling, emissive readability tuning, corridor-scale normalization | Three.js GLTFLoader, SkeletonUtils |
| `apps/game/src/render/slime-trail-mesh.ts` | deterministic hashed slime-puddle mesh builder for monster slime trails | Three.js, world transform |
| `apps/game/src/render/procedural-textures.ts` | deterministic canvas-generated floor/ceiling/hard-wall/cargo/organic/plasma-blast textures plus powerup pictogram sprites | browser Canvas API, Three.js textures |
| `apps/game/src/audio/audio-director.ts` | WebAudio reactor ambience, bomb pulses, explosion/event sounds and proximity enemy tones | game-core/net events/state, Web Audio API |
| `apps/game/src/ui/hud.ts` | solo DOM HUD | game-core state |
| `apps/game/src/ui/chat-panel.ts` | DOM chat panel: general/room scopes, history rendering, input focus management releasing pointer lock | DOM |
| `apps/game/src/ui/deathmatch-hud.ts` | DeathMatch stats, scoreboard, timer, connection, respawn and result HUD | net-protocol state |
| `apps/game/src/world/transform.ts` | tile-to-world scale and eye height constants | none |
| `apps/game/src/styles.css` | fullscreen canvas, menu and horror HUD styling | none |
| `apps/game/props-visual-test.html` | visual verification harness driving the real ReactorRenderer with a hand-built state, URL-parameterized | dev-only page, not linked |
| `apps/game/creature-anim-test.html` | frame-driven creature-animation verification harness (spawn/kill scenarios) | dev-only page, not linked |
| `apps/game/creature-pose-test.html` | freeze-time pose viewer verifying clip content via mixer.setTime | dev-only page, not linked |
| `apps/game/blocks-visual-test.html` | soft-block instancing verification harness with draw-call stats | dev-only page, not linked |
| `apps/game/vite.config.ts` | Vite aliases, curated `assets/generated/runtime` public directory and watcher exclusion for replaceable runtime GLBs | Vite |

## Authoritative server — `apps/server`

| Path | Purpose | Depends on |
|---|---|---|
| `apps/server/src/index.ts` | HTTP health endpoint, optional static client serving, WebSocket entry path, per-IP connection admission + hello-timeout, validation/rate limits, permessage-deflate negotiation, fixed loop and broadcast | ws, game-core, maps, net-protocol, static-files, connection-gate |
| `apps/server/src/static-files.ts` | bounded static-file path resolution, MIME mapping, precompressed gzip selection, ETag/304 revalidation and traversal rejection | Node HTTP/fs/path |
| `apps/server/src/room-manager.ts` | multi-room lifecycle: on-demand creation, coded vs automatic matchmaking, capacity enforcement, FIFO waiting queue, reconnect-slot lookup across rooms | deathmatch-room, net-protocol |
| `apps/server/src/chat-service.ts` | app-level `/chat` WebSocket service: scoped general/room channels, history replay, sanitization, per-connection rate limiting | ws, net-protocol chat types |
| `apps/server/src/deathmatch-room.ts` | room membership with reconnect holds (slot + progress preserved for `RECONNECT_GRACE_TICKS`, rotating tokens), input sequencing/timeout, authoritative simulation adapter, round-ready flow, round statistics accumulation, snapshots and round reset | game-core, maps, net-protocol |
| `apps/server/src/connection-gate.ts` | per-IP sliding-window connection admission gate with injectable clock | none |
| `apps/server/test/connection-gate.test.ts` | window limit, per-IP independence, window slide and stale-IP eviction tests | Vitest |
| `apps/server/test/deathmatch-room.test.ts` | join/leave, input validation, bomb one-shot, snapshot and reset regression tests | Vitest |
| `apps/server/test/static-files.test.ts` | static path, gzip, ETag/304, missing-file and traversal regression tests | Vitest, Node HTTP/zlib |

## Gameplay core — `packages/game-core`

| Path | Purpose | Depends on |
|---|---|---|
| `packages/game-core/src/grid/types.ts` | tile/entity/rule type vocabulary | none |
| `packages/game-core/src/grid/grid.ts` | static grid parsing and tile coordinate helpers | grid types |
| `packages/game-core/src/rules/ruleset.ts` | classic-rules numeric constants | none |
| `packages/game-core/src/sim/rng.ts` | deterministic LCG helpers | none |
| `packages/game-core/src/sim/grid-motion.ts` | shared circular movement/collision helpers for grid actors | grid types |
| `packages/game-core/src/sim/simulation.ts` | authoritative fixed-tick single-player simulation including slime trails, broodmass slime bombs and multi-hit durability | grid, rules, rng, grid-motion |
| `packages/game-core/src/sim/deathmatch-simulation.ts` | authoritative fixed-tick 1–4 player DeathMatch simulation including slime trails, ownerless slime bombs and monster respawn | grid, rules, rng, grid-motion, blast helpers |
| `packages/game-core/src/index.ts` | public game-core export surface | internal modules |
| `packages/game-core/test/simulation.test.ts` | single-player rule and terminal-state regression tests | Vitest, game-core |
| `packages/game-core/test/deathmatch-simulation.test.ts` | DeathMatch respawn, scoring, monster-respawn and round-result regression tests | Vitest, game-core |

The core is renderer-independent: it does not import Three.js, DOM, WebSocket, audio or asset code.

## Map data — `packages/maps`

| Path | Purpose | Depends on |
|---|---|---|
| `packages/maps/src/schema.ts` | solo reactor map type, structural/reachability validation and initial-bomb escape validation | game-core grid/runtime types |
| `packages/maps/src/deathmatch-schema.ts` | DeathMatch arena structural, spawn-connectivity, powerup and monster-spawn validation | game-core grid/runtime types |
| `packages/maps/src/randomize.ts` | seeded population randomization: solo re-scatters the soft-block layout itself plus random hidden exit, deathmatch re-rolls the full layout over four-fold mirror-symmetric orbits; validator-checked with retry | game-core grid/runtime types, map schemas |
| `packages/maps/src/reactor-service-deck.ts` | enlarged 26×22 molten reactor service deck map data (v1) | map schema |
| `packages/maps/src/reactor-deathmatch-arena.ts` | 26×22 symmetric four-spawn DeathMatch arena data | DeathMatch map schema |
| `packages/maps/src/index.ts` | public maps export surface | internal modules |
| `packages/maps/test/reactor-service-deck.test.ts` | first-map validation and dimensions tests | Vitest, maps |
| `packages/maps/test/reactor-deathmatch-arena.test.ts` | DeathMatch arena validation, dimensions, spawn and distribution tests | Vitest, maps |

## Wire protocol — `packages/net-protocol`

| Path | Purpose | Depends on |
|---|---|---|
| `packages/net-protocol/src/types.ts` | protocol constants, roster/player/snapshot/message contracts | game-core types |
| `packages/net-protocol/src/chat.ts` | versioned chat protocol contracts, sanitizers, scope/history constants | none |
| `packages/net-protocol/src/validation.ts` | strict client/server message parsing, sanitization, input clamping and serialization | protocol types |
| `packages/net-protocol/src/index.ts` | public protocol export surface | types/validation |
| `packages/net-protocol/test/validation.test.ts` | valid/invalid wire-message regression tests | Vitest |

## Asset tooling

| Path | Purpose | Depends on |
|---|---|---|
| `tools/asset-pipeline/src/asset-report.ts` | recursive runtime asset inventory and unsupported-file report | Node fs/path |
| `tools/asset-pipeline/src/cli.ts` | `bmbdm-assets` CLI entry | asset report |
| `tools/asset-pipeline/test/asset-report.test.ts` | asset inventory regression test | Vitest |
| `tools/baku-authoring/README.md` | operator notes for regenerating Baku-owned runtime assets | none |
| `tools/baku-authoring/build-player-suit.mjs` | repeatable Baku player-suit build/export/preview pipeline | external `F:/Baku/bin/ba.exe` |
| `tools/baku-authoring/build-reactor-props.mjs` | repeatable Baku reactor-props build/export/preview pipeline | external `F:/Baku/bin/ba.exe` |
| `tools/baku-authoring/build-reactor-creatures.mjs` | repeatable Baku creature-pack build/export/preview pipeline | external `F:/Baku/bin/ba.exe` |
| `tools/baku-authoring/render-preview-views.mjs` | multi-angle review preview renderer for built suit/creature .blend assets | external `F:/Baku/bin/ba.exe` |
| `tools/baku-authoring/scripts/player-suit.js` | procedural 17-bone skinned pressure-suit source generator | Baku/Psychoscript |
| `tools/baku-authoring/scripts/player-suit-preview-lighting.js` | temporary suit preview lighting rig | Baku/Psychoscript |
| `tools/baku-authoring/scripts/reactor-props.js` | procedural cargo/organic/plasma-charge, powerup-prop, exit-hatch and wall rib/panel source generator with material-group mesh consolidation | Baku/Psychoscript |
| `tools/baku-authoring/scripts/reactor-props-preview-lighting.js` | temporary reactor-props preview lighting rig | Baku/Psychoscript |
| `tools/baku-authoring/scripts/reactor-creatures.js` | procedural simple/slime/broodmass creature generator with packed organic textures | Baku/Psychoscript |
| `tools/baku-authoring/scripts/reactor-creatures-preview-lighting.js` | temporary creature preview floor/lighting rig | Baku/Psychoscript |
| `assets/source/player-suit.blend` | generated editable suit source scene | regenerated, not hand-edited |
| `assets/source/reactor-props.blend` | generated editable prop-pack source scene | regenerated, not hand-edited |
| `assets/source/reactor-creatures.blend` | generated editable creature-pack source scene | regenerated, not hand-edited |
| `assets/generated/runtime/player-suit.glb` | runtime player-suit asset | staged through `tmp/baku-authoring/` and copied after geometry QA |
| `assets/generated/runtime/reactor-props.glb` | runtime reactor-prop asset | staged through `tmp/baku-authoring/` and copied after geometry QA |
| `assets/generated/runtime/reactor-creatures.glb` | runtime creature-pack asset | staged through `tmp/baku-authoring/` and copied after geometry QA |
| `assets/previews/player-suit.png` | suit visual inspection render | regenerated, not a runtime asset |
| `assets/previews/reactor-props.png` | reactor-props visual inspection render | regenerated, not a runtime asset |
| `assets/previews/reactor-creatures.png` | reactor-creatures visual inspection render | regenerated, not a runtime asset |

Baku itself is external at `F:/Baku` and is not part of the runtime dependency graph.

## Documentation

| Path | Purpose |
|---|---|
| `docs/game-design/01-concept.md` | game concept, rules contract, vertical-slice criteria |
| `docs/game-design/02-multiplayer-deathmatch.md` | confirmed DeathMatch respawn, frag, monster and suit-color rules |
| `docs/technical/architecture.md` | module ownership and technical structure |
| `docs/technical/multiplayer-architecture.md` | implemented authoritative server/client/network baseline |
| `docs/technical/development-plan.md` | current state and forward gates |
| `docs/technical/baku-integration.md` | safe Baku usage constraints and repeatable asset workflow |
| `docs/restart/baku-audit-summary.md` | static audit evidence for the installed Baku release |
| `docs/code-map.md` | this file |
| `docs/code-index.md` | symbol/file index |
| `docs/context-cache.md` | current working context for the next session |
| `docs/WorkSession/ses1/` | restart/foundation session record |
| `docs/WorkSession/ses2/` | multiplayer DeathMatch/model session record |
| `docs/WorkSession/ses3/` | realistic reactor material/prop session record |
| `docs/WorkSession/ses4/` | detailed suit/creature model session record |
| `docs/WorkSession/ses5/` | articulated skinned player-suit session record |
| `docs/WorkSession/ses6/` | public multiplayer deployment session record |
| `docs/WorkSession/ses7/` | post-reset redeployment session record |
| `docs/WorkSession/ses8/` | realism/randomization/input/sprint/deployment session record |
| `docs/WorkSession/ses9/` | monster-attack/symmetric-layout/protocol-v3 session record |
| `docs/WorkSession/ses_summary.md` | master session index |
