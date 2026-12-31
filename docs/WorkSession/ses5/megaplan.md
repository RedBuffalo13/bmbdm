# Session 5 megaplan — realistic articulated player suit

**Date:** 2026-12-22
**Scope:** player-suit-only visual/animation quality pass

## Phase D — contract and architecture

- [x] Audit the existing suit generator, GLB loader, procedural fallback and renderer animation path.
- [x] Probe whether the current Baku/Psychoscript environment can reliably author/export armature-based skinned or bone-parented suits.
- [x] Decide rig architecture explicitly:
  - preferred fallback-safe baseline: richer hierarchical rigid rig with torso/shoulder/elbow/hip/knee/foot pivots;
  - optional upgrade: exported skinned/armature animation only if the probe proves repeatable and runtime integration remains simple.
- [x] Freeze the extended pivot/material contract and animation requirements.

## Phase S — realistic suit model

- [x] Redesign proportions away from boxy toy-like symmetry:
  - anatomically plausible shoulder/waist/limb spacing;
  - narrower flexible undersuit visible at joints/waist;
  - layered asymmetric hard armor plates rather than large rectangular shells;
  - improved pelvis/torso silhouette and neck/helmet transition;
  - shaped boots/gloves instead of simple block/capsule endings.
- [x] Increase costume realism:
  - fabric/pressure-layer seams and ribbed flexible joints;
  - overlapping plates, edge thickness variation, buckles/straps/pouches;
  - believable backpack/oxygen assembly and chest control details;
  - improved helmet/visor integration while retaining classic rounded Bomberman readability.
- [x] Preserve material identity: `SuitWhite`, flexible dark materials, metals, `SuitAccent`, `SuitVisor`.
- [x] Regenerate `.blend`, runtime `.glb` and preview within a documented triangle/byte budget.

## Phase R — articulation/animation

- [x] Extend the rig contract beyond whole-limb pivots.
- [x] Implement idle breathing/weight shift instead of perfectly static posture.
- [x] Implement walk/run cycles with hip/knee/foot articulation, counter-phase arm swing, torso counter-rotation, vertical bob and subtle suit lag.
- [x] Blend movement amount smoothly; avoid mechanical constant-amplitude limb rotation at idle.
- [x] Preserve spawn-protection emissive pulse.
- [x] Keep procedural fallback compatible with the same animation interface where feasible.

## Phase G — runtime integration

- [x] Update `player-suit-model.ts` types/procedural fallback as needed.
- [x] Update `player-suit-glb.ts` validation/instantiation for the extended rig.
- [x] Update `reactor-renderer.ts` movement sampling so animation phase and direction are stable.
- [x] Preserve disposal/resource ownership behavior.

## Phase V — verification and closeout

- [x] Generate final suit preview and inspect it visually.
- [x] Browser-probe the GLB contract, material recoloring, first-person helmet hiding and bounds.
- [x] Browser-verify DeathMatch integration and measure frame/heap impact.
- [x] Run `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm run assets:check`.
- [x] Update code-map/index/context-cache/architecture/Baku docs and close session records.

## File plan

| Path | Action |
|---|---|
| `tools/baku-authoring/scripts/player-suit.js` | major redesign |
| `tools/baku-authoring/scripts/player-suit-preview-lighting.js` | adjust only if inspection readability requires it |
| `tools/baku-authoring/build-player-suit.mjs` | adjust preview/export contract only if needed |
| `apps/game/src/render/player-suit-model.ts` | extended animation interface/fallback |
| `apps/game/src/render/player-suit-glb.ts` | extended rig validation/instantiation |
| `apps/game/src/render/reactor-renderer.ts` | richer motion sampling/animation state |
| `assets/source/player-suit.blend` | regenerate |
| `assets/generated/runtime/player-suit.glb` | regenerate |
| `assets/previews/player-suit.png` | regenerate |
| `docs/` | update live navigation/session evidence |

## Acceptance gates

- The silhouette no longer reads as a single boxy wind-up robot at gameplay distance.
- Limbs articulate at meaningful joints rather than rotating as rigid whole-leg/whole-arm cylinders.
- Idle and movement both have visible weight; no perfectly frozen pose.
- White/off-white suit identity and slot-color accents remain readable.
- GLB fallback and per-player resource ownership still work.
- Browser remains interactive and all project checks pass.
