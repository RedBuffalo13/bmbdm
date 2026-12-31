# Session 8 changes list

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## P0 — baseline and sourcing

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 1 | D-01 | Measure baseline texture sizes, material inputs, geometry sources and engine lighting | session docs | [x] |
| 2 | D-02 | Probe Baku capabilities | `tmp/ses8_capability_probe.js` | [x] |
| 3 | D-03 | Back up current runtime GLBs and previews | `tmp/ses8-baseline/` | [x] |
| 4 | A-01 | Source and verify CC0 scanned materials | `assets/source/scanned/` | [x] |

## P1 — engine lighting

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 5 | E-01 | Add environment map | `apps/game/src/render/reactor-renderer.ts` | [x] |
| 6 | E-02 | Raise flashlight shadow resolution and measure cost | `apps/game/src/render/reactor-renderer.ts` | [x] |

## P1 — player suit

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 7 | S-01 | UV unwrap with consistent texel density | `tools/baku-authoring/scripts/player-suit.js` | [x] |
| 8 | S-02 | Full PBR map sets at 1024–2048 px | `tools/baku-authoring/scripts/player-suit.js` | [x] |
| 9 | S-03 | Fabric sheen and visor clearcoat | `tools/baku-authoring/scripts/player-suit.js` | [x] |
| 10 | S-04 | Geometry refinement | `tools/baku-authoring/scripts/player-suit.js` | [x] |

## P1 — creatures

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 11 | C-01 | PBR map sets for creature materials | `tools/baku-authoring/scripts/reactor-creatures.js` | [x] |
| 12 | C-02 | Continuous remeshed bodies | `tools/baku-authoring/scripts/reactor-creatures.js` | [x] |

## P2 — verification and closeout

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 13 | V-01 | GLB structure validation | `assets/generated/runtime/` | [x] |
| 14 | V-02 | Project checks | workspace | [x] |
| 15 | V-03 | Browser smoke and frame-time spot check | browser | [~] |
| 16 | V-04 | Previews for user review | `assets/previews/` | [x] |
| 17 | D-04 | Close session docs and live docs | `docs/` | [ ] |

## P3 — scope expansion round 1 (user-directed): pictograms, anatomy passes, randomization, input

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 18 | PI-01 | Powerup pictogram billboards (bomb/flame/lightning) | `apps/game/src/render/procedural-textures.ts`, `reactor-renderer.ts` | [x] |
| 19 | AN-01 | Organic limbs/gloves/boots pass 1-3 (muscle forms, V-taper, glutes) | `tools/baku-authoring/scripts/player-suit.js` | [x] |
| 20 | AN-02 | Hand fix: cuff overlap, separated fingers, palm-to-thigh orientation | `tools/baku-authoring/scripts/player-suit.js` | [x] |
| 21 | AN-03 | Pelvis+glutes continuous remesh replacing ball | `tools/baku-authoring/scripts/player-suit.js` | [x] |
| 22 | RN-01 | Population randomization module (positions) | `packages/maps/src/randomize.ts` | [x] |
| 23 | RN-02 | Soft-layout re-scattering + random exit + validate-retry | `packages/maps/src/randomize.ts` | [x] |
| 24 | RN-03 | Solo/deathmatch integration | `apps/game/src/app/solo-mode.ts`, `apps/server/src/deathmatch-room.ts` | [x] |
| 25 | IN-01 | InputSource abstraction + keyboard refactor | `apps/game/src/input/` | [x] |
| 26 | IN-02 | Gamepad input | `apps/game/src/input/gamepad-input.ts` | [x] |
| 27 | IN-03 | Touch input + mobile default | `apps/game/src/input/touch-input.ts` | [x] |
| 28 | IN-04 | Menu controls selector + hints | `apps/game/src/app/create-game-app.ts` | [x] |

## P4 — scope expansion round 2 (user-directed): sprint mode

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 29 | SP-01 | sprintSpeedMultiplier + PlayerInput.sprint in both sims | `packages/game-core/` | [x] |
| 30 | SP-02 | Wire protocol v2 with sprint flag | `packages/net-protocol/` | [x] |
| 31 | SP-03 | Server sprint pass-through | `apps/server/` | [x] |
| 32 | SP-04 | Client bindings: Shift / LB-L3 / stick-edge | `apps/game/src/input/` | [x] |
| 33 | SP-05 | Predictor sprint parity | `apps/game/src/net/local-motion-predictor.ts` | [x] |
| 34 | SP-06 | Sprint displacement test | `packages/game-core/test/simulation.test.ts` | [x] |

## P5 — deployment automation and redeploy

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 35 | DP-01 | Protocol-v2 redeploy with verification | server | [x] |
| 36 | DP-02 | Permanent `scripts/deploy-upload.py` + `pnpm deploy` | `scripts/`, `package.json` | [x] |
| 37 | DP-03 | Documentation actualization (cache, session index) | `docs/` | [x] |
