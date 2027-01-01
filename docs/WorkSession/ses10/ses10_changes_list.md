# ses10 — changes list

Legend: `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## P0 — instrumentation & CI

| # | ID | Description | Files | Status |
|---|----|-------------|-------|--------|
| 1 | I-01 | Client perf monitor: FPS, frame-time histogram, render stats; F3 overlay behind `?debug=1` | `apps/game/src/app/perf-monitor.ts`, `perf-overlay.ts`, `deathmatch-mode.ts`, `solo-mode.ts` | [x] |
| 2 | I-02 | `perf-report` client message (optional, backwards-compatible) + server journald logging | `packages/net-protocol/src/types.ts`, `apps/server/src/index.ts` | [x] |
| 3 | I-03 | Round-stats accumulator (peakPlayers, frags, deaths by cause, powerup pickups) logged at round end | `apps/server/src/deathmatch-room.ts` + unit test | [x] |
| 4 | I-04 | GitHub Actions CI (build/lint/typecheck/test) + README badges | `.github/workflows/ci.yml`, `README.md`, `README.ru.md` | [x] |

## P0 — protocol v5

| # | ID | Description | Files | Status |
|---|----|-------------|-------|--------|
| 5 | R-01 | Protocol v5: `hello.reconnectToken`, `welcome.reconnectToken`, `players[].connected`, `waiting-ready` + `readySlots`, client `ready` message | `packages/net-protocol/src/types.ts`, `validation.ts`, `index.ts` | [x] |
| 6 | R-02 | Server room logic: disconnectPlayer/reconnectPlayer, grace expiry in step(), ready-flow round restart | `apps/server/src/deathmatch-room.ts` | [x] |
| 7 | R-03 | RoomManager reconnect-scan + disconnected-slot reaping | `apps/server/src/room-manager.ts` | [x] |
| 8 | R-04 | Wiring: reconnect routing in hello, close-flow grace, ready handling | `apps/server/src/index.ts` | [x] |
| 9 | R-05 | Client auto-reconnect: exponential backoff, token storage keyed to room, ready input | `apps/game/src/net/deathmatch-socket.ts`, `deathmatch-mode.ts` | [x] |
| 10 | R-06 | HUD: waiting-ready status, roster connected indicators, connection labels | `apps/game/src/ui/deathmatch-hud.ts` | [x] |
| 11 | F-01 | Reconnect token moved sessionStorage → localStorage (tab close killed the canonical reconnect path) | `apps/game/src/net/deathmatch-socket.ts` | [x] |

## P1 — gameplay

| # | ID | Description | Files | Status |
|---|----|-------------|-------|--------|
| 12 | G-01 | `bomb-kick` powerup type, contact-kick detection + sliding phase, fuse ticks while sliding, rest at first blocked tile | `packages/game-core/src/grid/types.ts`, `sim/deathmatch-simulation.ts`, `sim/simulation.ts` | [x] |
| 13 | G-02 | Body blocking: players collide (ruleset flag `playerBodyBlocking` for rollback) | `packages/game-core/src/rules/ruleset.ts`, `sim/deathmatch-simulation.ts` | [x] |
| 14 | G-03 | Powerup placements: arena +4, service deck +2 (positions validated programmatically) | `packages/maps/src/reactor-deathmatch-arena.ts`, `reactor-service-deck.ts` | [x] |
| 15 | G-04 | Protocol: POWERUP_TYPES, `PlayerSnapshot.bombKick`, `BombSnapshot.sliding` | `packages/net-protocol/src/types.ts`, `validation.ts` | [x] |
| 16 | G-05 | Rendering: kick pictogram texture, powerup material, sliding bomb interpolation; HUD KICK indicator both modes; kick audio | `apps/game/src/render/procedural-textures.ts`, `reactor-renderer.ts`, `ui/deathmatch-hud.ts`, `ui/hud.ts`, `audio/audio-director.ts` | [x] |

## P1 — fixes in flight

| # | ID | Description | Files | Status |
|---|----|-------------|-------|--------|
| 17 | F-02 | CI-caught typecheck failure: `tryJoin(x, null)` fixtures vs `string \| undefined` param | `apps/server/test/room-manager.test.ts` | [x] |
| 18 | F-03 | LF restoration in 4 CRLF-polluted files | perf-monitor/overlay, deathmatch-socket, simulation test | [x] |
| 19 | F-04 | Kick contact detection fixed — collision stops players exactly at tile boundary so strict intersection never fired | `packages/game-core/src/sim/deathmatch-simulation.ts` | [x] |

## Deferred (megaplan phases beyond this session)

- M4 content assets (exit hatch, wall/rib modules, powerup props) — [ ]
- M5 creature animation (gated on FPS baseline from I-01 data) — [ ]
- M6 rate-limit + bundle size — [ ]
- M7 playtest package + balance iteration — [ ]
