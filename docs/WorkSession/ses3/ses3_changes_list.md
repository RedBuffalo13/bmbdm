# Session 3 changes list

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## P0 — visual-only contract

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 1 | D-01 | Open Session 3 docs and freeze gameplay scope | `docs/WorkSession/ses3/` | [x] |
| 2 | D-02 | Define first art slice and asset contracts/budgets | `docs/WorkSession/ses3/` | [x] |

## P1 — textures/materials/lighting

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 3 | T-01 | Upgrade procedural reactor textures | `apps/game/src/render/procedural-textures.ts` | [x] |
| 4 | T-02 | Improve material response, tone mapping, fog and lighting | `apps/game/src/render/reactor-renderer.ts` | [x] |
| 5 | T-03 | Capture visual comparison evidence | `docs/WorkSession/ses3/reactor-solo-visual.png`, `assets/previews/reactor-props.png` | [x] |

## P1 — Baku prop asset pack

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 6 | A-01 | Implement reactor-props Baku generator | `tools/baku-authoring/scripts/reactor-props.js` | [x] |
| 7 | A-02 | Implement repeatable reactor-props builder and preview | `tools/baku-authoring/build-reactor-props.mjs` | [x] |
| 8 | A-03 | Generate/validate reactor prop GLB assets | `assets/generated/runtime/`, `assets/source/`, `assets/previews/` | [x] |

## P1 — renderer integration

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 9 | R-01 | Implement GLB prop loader/factory with safe resource ownership | `apps/game/src/render/reactor-props-glb.ts` | [x] |
| 10 | R-02 | Integrate prop preloading/fallback into solo mode | `apps/game/src/app/solo-mode.ts` | [x] |
| 11 | R-03 | Integrate prop preloading/fallback into DeathMatch mode | `apps/game/src/app/deathmatch-mode.ts` | [x] |
| 12 | R-04 | Update live code map/index/context cache | `docs/` | [x] |

## P2 — verification/closeout

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 13 | V-01 | Run build/lint/typecheck/test/assets checks | root | [x] |
| 14 | V-02 | Browser-smoke solo and DeathMatch, measure performance impact | browser | [x] |
| 15 | V-03 | Close session docs and summary index | `docs/WorkSession/` | [x] |
