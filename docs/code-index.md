# Code index

**Status:** live index v5.0 · 2027-01-02
**Scope:** public symbols, entry points, deployment packaging and test coverage in the current workspace

## Root entry points

| Symbol / file | Location | Role |
|---|---|---|
| `pnpm dev` | root `package.json` | start Vite browser game |
| `pnpm dev:server` | root `package.json` | build/start authoritative DeathMatch server |
| `pnpm build` | root `package.json` | build libraries, server and production browser bundle |
| `pnpm lint` | root `package.json` | ESLint workspace check |
| `pnpm typecheck` | root `package.json` | build libraries, then strict no-emit checks including tests |
| `pnpm test` | root `package.json` | all workspace Vitest suites |
| `pnpm run assets:player-suit` | root `package.json` | regenerate player-suit `.blend`, runtime `.glb` and preview render through Baku |
| `pnpm run assets:reactor-props` | root `package.json` | regenerate reactor-props `.blend`, runtime `.glb` and preview render through Baku |
| `pnpm run assets:reactor-creatures` | root `package.json` | regenerate reactor-creatures `.blend`, runtime `.glb` and preview render through Baku |
| `pnpm run assets:check` | root `package.json` | inspect `assets/generated/runtime` with the asset-pipeline CLI |
| `pnpm run package:deploy` | root `package.json` | assemble `tmp/deploy/bmbdm-deploy/` and `tmp/deploy/bmbdm-deploy.tar.gz` after a production build |
| `pnpm deploy` | root `package.json` | package and upload the deployment archive to the public server in one step |
| `pnpm deploy:upload` | root `package.json` | upload the already-assembled archive without repackaging |
| `sync-workspace-packages.mjs` | `scripts/` | regenerate injected `@bmbdm/*` copies |
| `package-deployment.mjs` | `scripts/` | copy runtime server/client artifacts, workspace dependencies, `ws` and precompressed gzip siblings into the deployment archive |
| `deploy-upload.py` | `scripts/` | SFTP upload with pinned host key and ed25519 key auth, SHA-256 verification, backup rotation, systemd unit sync, restart and health wait |
| `bmbdm-deathmatch.service` | `scripts/` | canonical hardened systemd unit (user bmbdm, MAX_ROOMS=6, capability-bounded); synced onto the server on every deploy |

## Harness/root documents

| Symbol / file | Location | Role |
|---|---|---|
| `AGENTS.md` | root | standing agent instructions and project facts |
| `WORKRULES.md` | root | mandatory project working rules |

## `packages/game-core`

| Symbol | Location | Role |
|---|---|---|
| `CLASSIC_RULESET` | `src/rules/ruleset.ts` | 30 Hz solo rules constants: movement plus sprint multiplier, bomb fuse/range, powerup caps, bomb-kick slide speed, 420-second timer (DeathMatch pins 240), enemy speeds, slime-trail length, slime-bomb movement interval/blast range, broodmass hit points, player-body-blocking toggle |
| `Ruleset` | `src/rules/ruleset.ts` | rules object type |
| `TilePos`, `Vec2` | `src/grid/types.ts` | logical coordinate types |
| `TileKind`, `SoftTileKind`, `SoftBlockKind`, `PowerUpType`, `EnemyType`, `GameStatus`, `BombKind` | `src/grid/types.ts` | simulation vocabulary |
| `parseStaticGrid` | `src/grid/grid.ts` | parse/validate rectangular text tile layout |
| `tileKey`, `sameTile`, `tileOf`, `tileCenter`, `insideGrid`, `tileAt` | `src/grid/grid.ts` | tile coordinate helpers |
| `isSoftTile`, `softKindOf` | `src/grid/grid.ts` | type-narrowing soft-block type mapping |
| `nextRngState`, `rngUnit` | `src/sim/rng.ts` | deterministic RNG stream |
| `circleCollidesTiles`, `moveCircleWithCollision` | `src/sim/grid-motion.ts` | shared circular actor collision and axis-clamped grid movement helpers |
| `GameSimulation` | `src/sim/simulation.ts` | fixed-tick authoritative classic-rules solo simulation |
| `computeBlastTiles` | `src/sim/simulation.ts` | cardinal blast propagation with hard/soft stopping rules |
| `circleIntersectsTile` | `src/sim/simulation.ts` | circular entity/tile overlap test |
| `PlayerInput`, `PlayerState`, `BombState`, `ExplosionState`, `EnemyState`, `PowerUpState`, `ExitState`, `SimulationState` | `src/sim/simulation.ts` | solo simulation state contracts |
| `GameEvent` | `src/sim/simulation.ts` | solo bomb, explosion, powerup, exit, enemy (`enemy-hit`/`enemy-killed`/`slime-bomb-dropped`), player and terminal event union |
| `DEATHMATCH_RULESET` | `src/sim/deathmatch-simulation.ts` | classic constants plus 3-second player respawn, 2-second spawn protection and 5-second monster respawn |
| `DeathmatchSimulation` | `src/sim/deathmatch-simulation.ts` | fixed-tick authoritative 1–4 player DeathMatch simulation |
| `DeathmatchPlayerState`, `DeathmatchBombState`, `DeathmatchExplosionState`, `DeathmatchEnemyState`, `DeathmatchSimulationState` | `src/sim/deathmatch-simulation.ts` | multiplayer simulation state contracts |
| `DeathmatchEvent` | `src/sim/deathmatch-simulation.ts` | multiplayer bomb, explosion, powerup, monster (`monster-hit`/`monster-killed`/`slime-bomb-dropped`/`monster-respawned`), kill/frag, respawn and round-result event union |

### Game-core test coverage

`packages/game-core/test/simulation.test.ts` covers initial loadout, blast preview stopping, fuse/soft-block destruction, powerup reveal/collection/effects, chain reactions, timeout pressure spawns, movement clamping, bomb pass-through/solidification, deterministic seeded enemy movement, enemy blast death, player blast death, enemy contact death, sprint displacement ratio, crawler slime-trail tracking/killing, broodmass slime-bomb drop cadence/blast behavior, multi-hit durability counting per distinct bomb and exit reveal/unlock/relock/victory.

`packages/game-core/test/deathmatch-simulation.test.ts` covers four-slot spawning, per-owner bomb capacity/pass-through, player-kill frag attribution, self-kill exclusion, monster-kill exclusion, spawn protection (including trail death protection), player respawn/loadout reset, monster blast death/respawn, slime-bomb null ownership, crawler trails, broodmass multi-hit durability, monster bomb pass-through, broodmass slime immunity, deterministic seeded movement, unique-winner and draw resolution, no post-round respawn, bomb-kick contact/sliding mechanics and player body blocking.

## `packages/maps`

| Symbol | Location | Role |
|---|---|---|
| `ReactorMapDefinition` | `src/schema.ts` | versioned reactor map contract extending runtime map data |
| `validateMapDefinition` | `src/schema.ts` | validates boundaries, spawn marker, hidden powerups, exit placement, destructible reachability and floor escape from the initial bomb blast |
| `REACTOR_SERVICE_DECK_V0` | `src/reactor-service-deck.ts` | 26×22 enlarged deck: one spawn, 8 initial enemies (4 shambler + 3 crawler + 1 broodmass), 6 hidden powerups (2 per type), hidden exit, two pressure spawns |
| `DeathmatchArenaDefinition` | `src/deathmatch-schema.ts` | versioned DeathMatch arena contract extending multiplayer runtime map data |
| `validateDeathmatchArenaDefinition` | `src/deathmatch-schema.ts` | validates boundaries, four spawn markers, floor connectivity, initial bomb escapes, hidden powerups and monster-spawn reachability/distance |
| `REACTOR_DEATHMATCH_ARENA_V0` | `src/reactor-deathmatch-arena.ts` | symmetric 26×22 arena: four spawns, twelve monsters (4 shambler + 4 crawler + 4 broodmass on mirror-symmetric tiles), twelve symmetric hidden powerups |
| `randomizeReactorMapPopulation` | `src/randomize.ts` | seeded solo population randomizer: re-scatters the soft-block layout, hides the exit under a random soft block, places powerups/enemies; validator-checked with retry |
| `randomizeDeathmatchArenaPopulation` | `src/randomize.ts` | seeded deathmatch randomizer: re-scatters the soft-block layout over four-fold mirror-symmetric orbits plus powerups/monsters; validator-checked with retry |
| `rollPopulationSeed` | `src/randomize.ts` | fresh random seed source for per-run/per-round rerolls |

## `packages/net-protocol`

| Symbol | Location | Role |
|---|---|---|
| `NET_PROTOCOL_VERSION` | `src/types.ts` | wire protocol version, currently `5` (input `sprint` since v2; snapshot bomb/explosion `kind`, enemy `hitsTaken`/`trailTiles` since v3; v4 adds `hello.room`, `welcome.room`, `queued`; v5 adds reconnect tokens + `connected` flags and round-ready flow) |
| `PLAYER_ACCENTS` | `src/types.ts` | cyan/orange/violet/lime slot identity order |
| `SNAPSHOT_INTERVAL_TICKS`, `ROUND_RESET_TICKS`, `MAX_ROOM_PLAYERS`, `RECONNECT_GRACE_TICKS`, `ROUND_READY_TIMEOUT_TICKS` | `src/types.ts` | snapshot cadence, post-round reset delay, room capacity, reconnect hold (1800 ticks) and ready timeout (900 ticks) |
| `ClientMessage`, `ServerMessage`, `DeathmatchSnapshotState`, `PlayerSnapshot`, `RosterEntry`, `RoomEvent`, `PerfReport` | `src/types.ts` | wire/state contracts including client performance telemetry payload |
| `parseClientMessage`, `parseServerMessage` | `src/validation.ts` | strict JSON wire validation |
| `serializeClientMessage`, `serializeServerMessage` | `src/validation.ts` | JSON serialization boundary |
| `sanitizePlayerName`, `clampInputAxis` | `src/validation.ts` | untrusted-input normalization helpers |
| `CHAT_PROTOCOL_VERSION`, `CHAT_MAX_MESSAGE_LENGTH`, `CHAT_HISTORY_LIMIT` | `src/chat.ts` | chat wire constants — chat protocol versioned independently (v2: `subscribe`/`history`/`message` carry optional room discriminator) |
| `ChatClientMessage`, `ChatServerMessage`, `ChatMessage`, `ChatScope` | `src/chat.ts` | chat wire contracts (`hello`/`subscribe`/`message` client → `welcome`/`history`/`message`/`reject` server) |
| `parseChatClientMessage`, `parseChatServerMessage`, `serializeChatClientMessage`, `serializeChatServerMessage` | `src/chat.ts` | strict chat wire validation/serialization |
| `sanitizeChatName`, `sanitizeChatText` | `src/chat.ts` | chat input normalization (control-character stripping, whitespace collapse, length caps) |

## `apps/server`

| Symbol | Location | Role |
|---|---|---|
| `DeathmatchRoom` | `src/deathmatch-room.ts` | room membership with reconnect holds (slot + progress preserved, rotating tokens), input sequencing/timeout, simulation adapter, round-ready flow, round statistics accumulation, snapshot mapping and round reset |
| `RoomManager`, `normalizeRoomCode` | `src/room-manager.ts` | multi-room lifecycle: on-demand creation, hybrid auto/coded matchmaking, capacity enforcement (`MAX_ROOMS`), FIFO queue with ordered admissions, empty-room destruction, reconnect-slot lookup across rooms |
| server entry | `src/index.ts` | HTTP `/health` (rooms/players/queue counts), optional static client serving, central `upgrade` dispatcher routing `/ws` (game) and `/chat` (chat) to `noServer` WebSocketServers, per-IP connection admission + hello-timeout, per-room broadcast/scoped tick loop, 30s ping heartbeat reaping zombie sockets, message validation/rate limiting, perf-report/round-stats journaling |
| `serveStaticFile`, `staticFilePath` | `src/static-files.ts` | safe static path resolution, MIME types, precompressed gzip selection, ETag/304 handling and traversal rejection |
| `ConnectionGate` | `src/connection-gate.ts` | per-IP sliding-window connection admission checked before the websocket upgrade completes; limits env-configurable (`MAX_CONNECTIONS_PER_IP_PER_MINUTE`, `HELLO_TIMEOUT_MS`), refusals journaled |
| `ChatService` | `src/chat-service.ts` | `/chat` WebSocket endpoint: scope-isolated lobby/arena chat, per-scope 50-message history, per-connection rate limit, sanitization; exposes `handleUpgrade` for the central upgrade dispatcher |

## `apps/game`

| Symbol | Location | Role |
|---|---|---|
| `createGameApp` | `src/app/create-game-app.ts` | menu and direct-query mode dispatcher with lazy mode loading (dynamic imports prefetched after menu paint; initial bundle 25kB vs 743kB monolith); owns the app-level chat panel/socket (general scope in menu+solo, room scope in DeathMatch, T/Enter hotkey) |
| `createSoloMode` | `src/app/solo-mode.ts` | solo simulation/input/renderer/HUD/audio loop with reactor-prop preload/fallback |
| `createDeathmatchMode` | `src/app/deathmatch-mode.ts` | authoritative multiplayer client mode with suit/reactor-prop preload/fallback |
| `InputSource`, `InputFrame`, `InputKind` | `src/input/input-source.ts` | input abstraction consumed by solo and deathmatch modes |
| `createInputSource`, `detectDefaultInputKind` | `src/input/create-input-source.ts` | input-kind factory and mobile default detection |
| `PointerLockInput` | `src/input/pointer-lock-input.ts` | keyboard/mouse InputSource: pointer lock, WASD, Shift sprint, bomb sampling, restart |
| `GamepadInput` | `src/input/gamepad-input.ts` | gamepad InputSource: stick movement/look, LB/L3 sprint, A/RT bomb |
| `TouchInput` | `src/input/touch-input.ts` | touch InputSource: virtual stick, look drag, BOMB/restart buttons, stick-edge sprint |
| `DeathmatchSocket` | `src/net/deathmatch-socket.ts` | versioned WebSocket client with strict server-message parsing and auto-reconnect (per-room token in `localStorage`, rotated on welcome) |
| `ChatSocket` | `src/net/chat-socket.ts` | chat WebSocket client: hello/subscribe lifecycle, exponential-backoff reconnect, scope switching |
| `ChatPanel` | `src/ui/chat-panel.ts` | floating collapsible chat overlay (bottom-left): LOBBY/ARENA scope label, unread badge, connection status dot, message log with timestamps; input focus releases pointer lock |
| `PerfMonitor` | `src/app/perf-monitor.ts` | rolling frame-time statistics (fps avg/1% low); feeds overlay, debug handle and deathmatch perf-reports |
| `PerfOverlay` | `src/app/perf-overlay.ts` | F3-toggled performance readout active in `?debug=1` sessions |
| `exposeDebugHandle` | `src/app/debug-handle.ts` | `window.__bmbdm` camera/state/perf automation handle behind `?debug=1` |
| `SnapshotInterpolator` | `src/net/snapshot-interpolator.ts` | remote entity interpolation |
| `LocalMotionPredictor` | `src/net/local-motion-predictor.ts` | lightweight local movement prediction/correction smoothing |
| `ReactorRenderer` | `src/render/reactor-renderer.ts` | build/sync Three.js scene from solo or DeathMatch state, including instanced hard blocks, optional GLB props/creatures and local first-person visual suit offset |
| `createPlayerSuitModel` | `src/render/player-suit-model.ts` | jointed procedural fallback suit builder |
| `animatePlayerSuit` | `src/render/player-suit-model.ts` | shared phase-aware idle/walk/spawn-protection skeletal animation |
| `loadPlayerSuitFactory` | `src/render/player-suit-glb.ts` | load/validate the skinned GLB suit and produce recolorable skeleton-safe instances |
| `loadReactorPropFactory` | `src/render/reactor-props-glb.ts` | load/validate GLB cargo/organic/plasma-charge, powerup-prop, exit-hatch and wall rib/panel templates and produce shared-geometry instances |
| `applyReactorPropMaterials` | `src/render/reactor-props-glb.ts` | override named GLB prop materials with renderer-owned materials |
| `loadReactorCreatureFactory` | `src/render/reactor-creatures-glb.ts` | load/validate GLB creature templates, tune readability materials and produce shared-geometry enemy instances |
| `buildSlimeTrailGeometry` | `src/render/slime-trail-mesh.ts` | procedural organic slime-trail mesh builder: noise-edged domed puddles, satellite droplets, connective smears between adjacent tiles, vertex-color radial falloff, one merged geometry per crawler |
| `createFloorTexture`, `createCeilingTexture`, `createHardWallTexture`, `createCargoTexture`, `createOrganicTexture`, `createPlasmaBlastTexture` | `src/render/procedural-textures.ts` | procedural material and blast textures plus powerup pictograms |
| `AudioDirector` | `src/audio/audio-director.ts` | ambient hum, bomb urgency pulses, event sounds and proximity enemy voices |
| `Hud` | `src/ui/hud.ts` | solo DOM HUD state projection |
| `DeathmatchHud`, `accentColor` | `src/ui/deathmatch-hud.ts` | DeathMatch HUD and accent color mapping |
| `TILE_SIZE_METERS`, `PLAYER_EYE_HEIGHT_METERS`, `logicalToWorldX`, `logicalToWorldZ` | `src/world/transform.ts` | world scale conversion |

## `tools/asset-pipeline` and Baku authoring

| Symbol | Location | Role |
|---|---|---|
| `inspectAssetDirectory` | `tools/asset-pipeline/src/asset-report.ts` | recursively count runtime assets, bytes and unsupported files |
| `bmbdm-assets` | `tools/asset-pipeline/src/cli.ts` / package bin | CLI wrapper around asset inspection |
| `README.md` | `tools/baku-authoring/` | operator-facing regeneration contract for Baku-owned runtime assets |
| `build-player-suit.mjs` | `tools/baku-authoring/` | repeatable Baku suit session/export/preview build with staged runtime copy |
| `build-reactor-props.mjs` | `tools/baku-authoring/` | repeatable Baku reactor-props session/export/preview build with staged runtime copy |
| `build-reactor-creatures.mjs` | `tools/baku-authoring/` | repeatable Baku creature-pack session/export/preview build with staged runtime copy |
| `player-suit.js` | `tools/baku-authoring/scripts/` | procedural 17-bone skinned suit mesh/material/binding source |
| `player-suit-preview-lighting.js` | `tools/baku-authoring/scripts/` | temporary suit preview lighting rig |
| `reactor-props.js` | `tools/baku-authoring/scripts/` | procedural cargo/organic/plasma-charge, powerup-prop, exit-hatch and wall rib/panel mesh/material source with material-group joins |
| `reactor-props-preview-lighting.js` | `tools/baku-authoring/scripts/` | temporary reactor-props preview lighting rig |
| `reactor-creatures.js` | `tools/baku-authoring/scripts/` | procedural simple/slime/broodmass creature mesh/material source with packed organic textures |
| `reactor-creatures-preview-lighting.js` | `tools/baku-authoring/scripts/` | temporary creature preview floor/lighting rig |

## Design/technical navigation documents

| Symbol / file | Location | Role |
|---|---|---|
| `01-concept.md` | `docs/game-design/` | single-player concept, fantasy, constraints and content direction |
| `02-multiplayer-deathmatch.md` | `docs/game-design/` | confirmed DeathMatch respawn, frag, monster and suit-color rules |
| `architecture.md` | `docs/technical/` | module/process boundaries, asset pipeline and verification contract |
| `multiplayer-architecture.md` | `docs/technical/` | implemented authoritative server, wire protocol and client-sync baseline |
| `baku-integration.md` | `docs/technical/` | offline Baku boundary and repeatable player-suit/reactor-props/reactor-creatures pipelines |

## Session/navigation documents

| Symbol / file | Location | Role |
|---|---|---|
| `ses_summary.md` | `docs/WorkSession/` | master index of work sessions |
| `ses1_report.md` | `docs/WorkSession/ses1/` | restart/foundation closeout evidence |
| `reactor-first-slice.png` | `docs/WorkSession/ses1/` | visual smoke capture for the first browser slice |
| `ses2_report.md` | `docs/WorkSession/ses2/` | multiplayer DeathMatch/model closeout evidence |
| `ses3_report.md` | `docs/WorkSession/ses3/` | realistic reactor material/prop closeout evidence |
| `ses4_report.md` | `docs/WorkSession/ses4/` | detailed suit/creature model closeout evidence |
| `ses5_report.md` | `docs/WorkSession/ses5/` | realistic articulated player-suit closeout evidence |
| `ses6_report.md` | `docs/WorkSession/ses6/` | first public multiplayer deployment closeout evidence |
| `ses7_report.md` | `docs/WorkSession/ses7/` | post-reset redeployment closeout evidence |
| `ses8_report.md` | `docs/WorkSession/ses8/` | realism/randomization/input/sprint/deployment closeout evidence |
| `reactor-solo-visual.png` | `docs/WorkSession/ses3/` | current solo visual smoke capture |
| `player-suit.png` | `assets/previews/` | current generated player-suit inspection render |
| `reactor-props.png` | `assets/previews/` | current generated reactor-props inspection render |
| `reactor-creatures.png` | `assets/previews/` | current generated reactor-creatures inspection render |

## Validation commands and observed baseline

| Check | Current expectation |
|---|---|
| `pnpm build` | passes; production bundle warning only for Three.js chunk size |
| `pnpm lint` | passes |
| `pnpm typecheck` | passes, including package tests |
| `pnpm test` | passes: 164 tests across the workspace |
| `pnpm run assets:check` | passes over `assets/generated/runtime` with three files and `unsupportedFiles: []` |
| server smoke | `GET /health` returns JSON with protocolVersion 5, rooms/queued counts; e2e room-queue harness passes 10/10; live rate-limit probe verified in production (13th+ rapid connection refused, journaled) |
| browser smoke | menu, solo mode and DeathMatch mode render at `http://localhost:5173/`; GLB suit and reactor-prop load contracts verified in browser; public DeathMatch smoke rendered at `http://38.180.106.158/` |

