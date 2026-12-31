# Session 5 changes list

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## P0 — architecture/contract

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 1 | D-01 | Open Session 5 docs and freeze player-suit-only scope | `docs/WorkSession/ses5/` | [x] |
| 2 | D-02 | Audit current model/rig/animation path | runtime + authoring scripts | [x] |
| 3 | R-01 | Probe/decide feasible rig architecture | Baku/runtime | [x] |
| 4 | R-02 | Freeze extended pivot/material/animation contract | docs + implementation | [x] |

## P1 — realistic suit asset

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 5 | S-01 | Redesign suit proportions and body segmentation | `tools/baku-authoring/scripts/player-suit.js` | [x] |
| 6 | S-02 | Add realistic layered costume detail/materials, normal maps and hose routing | `tools/baku-authoring/scripts/player-suit.js` | [x] |
| 7 | S-03 | Regenerate/validate GLB and preview | `assets/` | [x] |
| 8 | S-04 | Iterate visual quality from inspection evidence | `assets/previews/` | [x] |

## P1 — animation/runtime

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 9 | G-01 | Extend player suit model/animation interface | `apps/game/src/render/player-suit-model.ts` | [x] |
| 10 | G-02 | Update GLB loader for extended rig contract | `apps/game/src/render/player-suit-glb.ts` | [x] |
| 11 | G-03 | Implement idle/walk/run procedural animation | `apps/game/src/render/` | [x] |
| 12 | G-04 | Update renderer motion sampling, first-person visual placement and preserve fallback/disposal | `apps/game/src/render/reactor-renderer.ts` | [x] |

## P2 — verification/closeout

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 13 | V-01 | Browser-probe contract/recolor/head hiding/bounds | browser | [x] |
| 14 | V-02 | Browser-verify DeathMatch integration/performance | browser | [x] |
| 15 | V-03 | Run build/lint/typecheck/test/assets checks | root | [x] |
| 16 | V-04 | Update live docs and close session records | `docs/` | [x] |
