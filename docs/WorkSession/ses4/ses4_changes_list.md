# Session 4 changes list

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## P0 — visual contract

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 1 | D-01 | Open Session 4 docs and freeze deferred-damage boundary | `docs/WorkSession/ses4/` | [x] |
| 2 | D-02 | Inventory runtime contracts/Baku capabilities and define asset budgets | `docs/WorkSession/ses4/` | [x] |

## P1 — detailed player suit

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 3 | S-01 | Redesign hard-surface player suit generator | `tools/baku-authoring/scripts/player-suit.js` | [x] |
| 4 | S-02 | Regenerate/validate detailed suit GLB and preview | `assets/` | [x] |
| 5 | S-03 | Browser-validate suit animation/recoloring contract | browser | [x] |

## P1 — creature pack

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 6 | C-01 | Implement three-creature Baku generator | `tools/baku-authoring/scripts/reactor-creatures.js` | [x] |
| 7 | C-02 | Implement repeatable creature builder and preview | `tools/baku-authoring/` | [x] |
| 8 | C-03 | Generate/validate creature GLB assets | `assets/` | [x] |

## P1 — renderer integration

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 9 | R-01 | Implement GLB creature loader/factory with safe resource ownership | `apps/game/src/render/` | [x] |
| 10 | R-02 | Integrate creature preloading/fallback into solo mode | `apps/game/src/app/solo-mode.ts` | [x] |
| 11 | R-03 | Integrate creature preloading/fallback into DeathMatch mode | `apps/game/src/app/deathmatch-mode.ts` | [x] |
| 12 | R-04 | Update live code map/index/context cache | `docs/` | [x] |

## P2 — verification/closeout

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 13 | V-01 | Run build/lint/typecheck/test/assets checks | root | [x] |
| 14 | V-02 | Browser-smoke solo and DeathMatch, measure performance impact | browser | [x] |
| 15 | V-03 | Close session docs and summary index | `docs/WorkSession/` | [x] |
