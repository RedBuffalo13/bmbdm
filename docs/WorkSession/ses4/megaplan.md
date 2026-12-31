# Session 4 megaplan — detailed suits and creature models

**Date:** 2026-12-22
**Scope:** visual-first suit/creature detail pass; special slime/egg damage mechanics deferred

## Phase D — scope and contracts

- [x] Record the expanded visual scope and the deferred-damage boundary in session docs.
- [x] Inventory current suit/enemy runtime contracts and Baku/Psychoscript capabilities.
- [x] Define asset contracts and budgets before generation:
  - suit pivots remain compatible with `HeadAssembly`, limb pivots, `SuitAccent`, `SuitVisor`;
  - simple creature and slime creature expose distinct roots/materials for runtime use;
  - large egg-layer creature is generated and previewed but not live-spawned in this session;
  - creature roots use predictable names and material names for validation/overrides.

## Phase S — detailed player suit

- [x] Redesign `tools/baku-authoring/scripts/player-suit.js` into a denser hard-surface suit:
  - armored helmet with dark visor and readable accent lighting;
  - chest/backpack armor plates, ribs, seams and reactor/oxygen details;
  - shoulder/armor plates with flexible dark joint material;
  - forearm/hand, thigh/shin/boot detail;
  - classic Bomberman rounded suit readability preserved.
- [x] Regenerate suit `.blend`, runtime `.glb` and preview with geometry QA.
- [x] Validate pivot/material contract in browser and keep per-instance resource cloning correct.

## Phase C — creature pack

- [x] Create `tools/baku-authoring/scripts/reactor-creatures.js` generating:
  - `CreatureSimple` — asymmetrical organic mass with tentacles and many eyes;
  - `CreatureSlime` — lower flowing neon-green slime mass with dripping/trailing lobes;
  - `CreatureBroodmass` — large slow brood-like organic mass with egg sacs, tentacles and eye clusters.
- [x] Create `tools/baku-authoring/build-reactor-creatures.mjs` and preview lighting.
- [x] Add `pnpm run assets:reactor-creatures`.
- [x] Generate `.blend`, runtime `.glb` and preview within a documented budget.
- [x] Use material separation for flesh, wet membrane, eyes, slime glow, egg sacs and emission details.

## Phase R — runtime integration

- [x] Add `apps/game/src/render/reactor-creatures-glb.ts` loader/factory with contract validation and safe shared-template geometry ownership.
- [x] Integrate `CreatureSimple` as the current `shambler` visual replacement when loaded.
- [x] Integrate `CreatureSlime` as the current `crawler` visual replacement when loaded.
- [x] Preserve procedural fallback if GLB loading fails.
- [x] Do not activate `CreatureBroodmass` in live spawns in this session.
- [x] Preserve enemy collision radius, movement speed, contact death, blast death, respawn behavior and HUD/audio behavior.
- [x] Update code-map/index/context-cache in the same iteration as implementation changes.

## Phase V — verification and closeout

- [x] Run `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm run assets:check`.
- [x] Browser-smoke solo and DeathMatch visual integration.
- [x] Capture visual evidence and measure approximate FPS/heap impact.
- [x] Inspect generated GLB node/mesh/triangle/byte budgets.
- [x] Update session problems/report/summary and live docs.

## File plan

| Path | Action |
|---|---|
| `tools/baku-authoring/scripts/player-suit.js` | redesign detailed hard-surface suit |
| `tools/baku-authoring/build-player-suit.mjs` | adjust preview contract only if needed |
| `tools/baku-authoring/scripts/reactor-creatures.js` | create procedural creature generator |
| `tools/baku-authoring/scripts/reactor-creatures-preview-lighting.js` | create preview lighting |
| `tools/baku-authoring/build-reactor-creatures.mjs` | create repeatable creature builder |
| `apps/game/src/render/reactor-creatures-glb.ts` | create creature loader/factory |
| `apps/game/src/render/reactor-renderer.ts` | integrate optional creature factory |
| `apps/game/src/app/solo-mode.ts` | preload creature assets with fallback |
| `apps/game/src/app/deathmatch-mode.ts` | preload creature assets alongside suit/props |
| `assets/source/player-suit.blend` | regenerate detailed source |
| `assets/generated/runtime/player-suit.glb` | regenerate detailed runtime asset |
| `assets/source/reactor-creatures.blend` | generate creature source |
| `assets/generated/runtime/reactor-creatures.glb` | generate runtime creature pack |
| `assets/previews/reactor-creatures.png` | generate inspection preview |
| `docs/technical/baku-integration.md` | update repeatable pipeline facts |
| `docs/code-map.md`, `docs/code-index.md`, `docs/context-cache.md` | update live navigation/cache |

## Acceptance gates

- Suit pivot/material contract remains compatible with existing animation/recoloring.
- Creature visuals are distinguishable from players, cargo, organic blockers and explosions.
- Simple/slime replacements remain readable at first-person gameplay distance.
- No gameplay-rule tests require modification because rules behavior did not change.
- Missing/invalid GLB assets fall back cleanly to procedural visuals.
- No shared-resource disposal regression occurs when enemies die or scenes rebuild.
- Browser remains interactive; any measured frame-cost regression is documented and justified.
