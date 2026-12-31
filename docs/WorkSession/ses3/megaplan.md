# Session 3 megaplan — realistic reactor models and textures

**Date:** 2026-12-22
**Scope:** visual-only reactor material/prop realism pass; gameplay remains frozen

## Phase D — scope and design contract

- [x] Record the visual-only scope and first art slice in session docs.
- [x] Update live technical planning docs only after implementation facts exist.
- [x] Define asset contracts and budgets before generation:
  - cargo crate variants fit inside one tile footprint and remain visually distinct from hard walls;
  - organic blockage variants are clearly non-industrial and fill the tile enough to read as blockers;
  - plasma charge remains small, grounded and readable beside the cyan blast preview;
  - every prop is generated through repeatable Baku scripts.

## Phase T — procedural textures, materials and lighting

- [x] Upgrade procedural reactor textures to higher-resolution detail with panel seams, rivets, corrosion, grime, wear and organic structure.
- [x] Improve material response using dedicated roughness/metalness/bump or normal treatment where practical.
- [x] Add cinematic tone mapping/exposure and refine fog/lighting without reducing tile/blast readability.
- [x] Reduce or replace the explicit glowing grid helper with material-based panel seams if readability remains intact.
- [x] Capture browser screenshots for visual comparison.

## Phase A — Baku reactor prop pack

- [x] Create `tools/baku-authoring/scripts/reactor-props.js` generating named modular prop roots:
  - `CargoCrateA`, `CargoCrateB`;
  - `OrganicBlockA`, `OrganicBlockB`;
  - `PlasmaCharge`.
- [x] Create `tools/baku-authoring/build-reactor-props.mjs` with unique session reset, geometry QA, GLB export, `.blend` source save and preview render.
- [x] Add `pnpm run assets:reactor-props`.
- [x] Generate `assets/source/reactor-props.blend`, `assets/generated/runtime/reactor-props.glb` and `assets/previews/reactor-props.png`.
- [x] Keep export within a documented first-slice budget; target less than 1 MB total GLB and avoid high-density sculpts.

## Phase R — runtime renderer integration

- [x] Add a GLB prop loader with contract validation and resource ownership rules that do not dispose shared geometry incorrectly.
- [x] Add procedural fallback for every prop type.
- [x] Preload reactor props in solo and DeathMatch without blocking network input longer than necessary.
- [x] Replace procedural soft-block/bomb visuals with GLB props when available.
- [x] Preserve exact bomb tile positions, blast lanes, collision behavior, enemy logic and UI state.
- [x] Update code-map/index/context-cache in the same iteration as implementation changes.

## Phase V — verification and closeout

- [x] Run `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm run assets:check`.
- [x] Run the repeatable asset generation command a second time or validate repeatability evidence.
- [x] Browser-smoke solo and DeathMatch rendering.
- [x] Measure approximate FPS/heap impact before closeout.
- [x] Update session problems/report/summary and live docs.

## File plan

| Path | Action |
|---|---|
| `apps/game/src/render/procedural-textures.ts` | upgrade procedural material detail |
| `apps/game/src/render/reactor-renderer.ts` | material/lighting/prop integration |
| `apps/game/src/render/reactor-props-glb.ts` | create GLB prop loader/factory |
| `apps/game/src/app/solo-mode.ts` | preload prop assets with fallback |
| `apps/game/src/app/deathmatch-mode.ts` | preload prop assets alongside suit |
| `tools/baku-authoring/scripts/reactor-props.js` | create procedural prop generator |
| `tools/baku-authoring/build-reactor-props.mjs` | create repeatable asset builder |
| `tools/baku-authoring/scripts/reactor-props-preview-lighting.js` | create preview lighting if needed |
| `assets/source/reactor-props.blend` | generate source asset |
| `assets/generated/runtime/reactor-props.glb` | generate runtime asset |
| `assets/previews/reactor-props.png` | generate inspection preview |
| `docs/technical/baku-integration.md` | update repeatable pipeline facts |
| `docs/code-map.md`, `docs/code-index.md`, `docs/context-cache.md` | update live navigation/cache |

## Acceptance gates

- Solo and DeathMatch gameplay behavior remain unchanged.
- Existing tests pass without gameplay-contract edits.
- Generated GLB loads in the browser; missing/invalid assets fall back cleanly.
- Cargo, organic blockage and plasma charge remain distinguishable at first-person gameplay distance.
- No shared-resource disposal regression occurs when soft blocks are destroyed or players leave.
- Browser remains interactive; any measured frame-cost regression is documented and justified.
