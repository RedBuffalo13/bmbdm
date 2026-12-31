# Session 2 changes list

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## P0 — design/architecture contract

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 1 | D-01 | Write DeathMatch rules baseline | `docs/game-design/` | [x] |
| 2 | D-02 | Write multiplayer network architecture baseline | `docs/technical/` | [x] |
| 3 | D-03 | Update context cache/code map/index during implementation | `docs/` | [x] |

## P1 — rules/map foundation

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 4 | C-01 | Implement DeathMatch simulation core | `packages/game-core/` | [x] |
| 5 | C-02 | Implement DeathMatch regression tests | `packages/game-core/test/` | [x] |
| 6 | C-03 | Implement 26×22 multiplayer arena and validation tests | `packages/maps/` | [x] |

## P1 — network slice

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 7 | N-01 | Create wire protocol package | `packages/net-protocol/` | [x] |
| 8 | N-02 | Create authoritative WebSocket server | `apps/server/` | [x] |
| 9 | N-03 | Create browser multiplayer client/sync flow | `apps/game/` | [x] |
| 10 | N-04 | Add scoreboard/respawn/end-state HUD for DeathMatch | `apps/game/` | [x] |

## P2 — player model/assets

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 11 | M-01 | Build colored player-suit model renderer | `apps/game/src/render/` | [x] |
| 12 | M-02 | Integrate remote/local suit bodies and color slots | `apps/game/` | [x] |
| 13 | A-01 | Start repeatable Baku player-suit asset authoring | `tools/baku-authoring/`, `assets/` | [x] |

## P2 — verification/closeout

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 14 | V-01 | Run full build/lint/typecheck/test and smoke checks | root | [x] |
| 15 | V-02 | Close session docs and summary index | `docs/WorkSession/` | [x] |
