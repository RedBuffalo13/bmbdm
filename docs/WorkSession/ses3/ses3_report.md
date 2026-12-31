# Session 3 report — realistic reactor models and textures

**Date:** 2026-12-22
**Scope:** visual-only realism pass for reactor environment materials plus the first modular Baku prop pack; gameplay rules, balance, networking and controls remained frozen
**Status:** closed

## Result

Session 3 is complete. The browser game now uses higher-detail procedural reactor materials, tuned horror lighting, textured plasma blast visuals and a repeatable Baku-generated cargo/organic/plasma-charge prop pack in both solo and DeathMatch. Gameplay logic and rule tests were not redesigned or edited for this visual pass.

Visual evidence:

- in-game solo capture: `docs/WorkSession/ses3/reactor-solo-visual.png` (838×890);
- generated prop-pack inspection render: `assets/previews/reactor-props.png` (960×540);
- generated suit inspection render: `assets/previews/player-suit.png` (480×640).

## Done by phase

### Phase D — scope and design contract

1. Opened Session 3 documentation with a visual-only scope.
2. Kept gameplay rules, balance, controls and networking outside the change scope.
3. Defined the first art slice as reactor materials, cargo blockers, organic blockages, plasma charge and explosion treatment.

### Phase T — procedural textures, materials and lighting

1. Reworked `apps/game/src/render/procedural-textures.ts`:
   - deterministic 512px floor/ceiling/hard-wall/cargo/organic textures;
   - panel seams, rivets, corrosion, scratches, grime, hatch plating and organic vein/ember detail;
   - `createPlasmaBlastTexture` with smoothed noise, radial/square falloff and filament structure.
2. Reworked material response in `apps/game/src/render/reactor-renderer.ts`:
   - textured materials use white base color so albedo detail is not double-darkened;
   - bump texture reuse, roughness/metalness tuning and DoubleSide floor/ceiling handling;
   - tone exposure `1.22`, stronger flashlight, moderate hemisphere/ambient fill and retained fog/horror contrast.
3. Replaced flat blast quads with textured plasma treatment:
   - blast preview and active explosions use the generated plasma texture;
   - active explosions add vertical translucent plasma curtains;
   - gameplay blast tiles, timings and collision were not changed.

### Phase A — Baku reactor prop pack

1. Added `tools/baku-authoring/scripts/reactor-props.js` generating:
   - `CargoCrateA`, `CargoCrateB`;
   - `OrganicBlockA`, `OrganicBlockB`;
   - `PlasmaCharge`.
2. Added `tools/baku-authoring/build-reactor-props.mjs` and `tools/baku-authoring/scripts/reactor-props-preview-lighting.js`.
3. Added root command `pnpm run assets:reactor-props`.
4. Applied hard-surface bevels and joined each prop root by material group before export.
5. Current `reactor-props.glb` export:
   - 11,084 triangles;
   - 17,008 vertices;
   - 901,304 bytes;
   - zero degenerate triangles/non-manifold edges;
   - GLB inspection after consolidation: 22 nodes / 17 meshes, down from 81 nodes / 76 meshes before consolidation.
6. Reworked both asset builders to stage GLBs in `tmp/baku-authoring/` and copy them into `assets/generated/runtime/` only after QA.
7. Current runtime asset inventory:
   - `player-suit.glb`: 599,360 bytes;
   - `reactor-props.glb`: 901,304 bytes;
   - total runtime GLB bytes: 1,500,664.

### Phase R — runtime renderer integration

1. Added `apps/game/src/render/reactor-props-glb.ts`:
   - validates required object roots and material names;
   - creates cargo/organic/plasma-charge instances from GLB templates;
   - supports renderer material overrides;
   - intentionally shares immutable template geometry between prop instances.
2. Integrated prop preloading/fallback in:
   - `apps/game/src/app/solo-mode.ts`;
   - `apps/game/src/app/deathmatch-mode.ts`.
3. Replaced procedural cargo/organic/plasma visuals with GLB props when available; procedural fallback remains for missing or invalid assets.
4. Added shared-geometry ownership protection:
   - prop meshes are marked `userData.sharedPropGeometry`;
   - renderer disposal skips those shared geometries;
   - per-instance procedural fallback geometry remains disposable;
   - player suits remain per-instance cloned resources because their lifetime/recoloring rules differ.
5. Converted static hard wall blocks to a single `InstancedMesh` and explicitly computed its bounding sphere.
6. Removed undeclared prototype geometry from the procedural soft-block fallback path; each fallback mesh now owns exactly the geometry created for it.
7. Vite now serves only `assets/generated/runtime/`; broader generated/authoring artifacts are no longer browser public content.

### Phase V — verification and visual/performance evidence

1. Browser solo smoke passed with GLB props loaded and visible.
2. Bomb placement/explosion visual smoke passed through synthetic key input; production input code was not changed for automation.
3. Browser DeathMatch smoke passed against the live server with GLB suits and reactor props rendering.
4. Measured browser performance varied by camera view/live match state:
   - solo spot checks after visual work: about 113–141 FPS;
   - DeathMatch spot checks: about 62–93 FPS;
   - heap observations: about 24–57 MB;
   - final live DeathMatch spot check: about 71 FPS / 35.7 MB heap;
   - final solo visual-scene spot check: about 141 FPS / 24.0 MB heap.
5. Performance numbers are evidence of interactive operation, not a controlled benchmark. A controlled camera-path frame-time benchmark remains future work.

## Verification commands and outcomes

Final verification chain completed with exit code 0:

```sh
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm run assets:check
```

Observed outcomes:

- `pnpm build` — pass; production bundle built successfully;
- `pnpm lint` — pass;
- `pnpm typecheck` — pass;
- `pnpm test` — pass: 7 test files / 50 tests:
  - game-core: 28 tests;
  - asset-pipeline: 1 test;
  - maps: 8 tests;
  - net-protocol: 6 tests;
  - server: 7 tests;
- `pnpm run assets:check` — pass:
  - root: `assets/generated/runtime`;
  - fileCount: 2;
  - totalBytes: 1,500,664;
  - unsupportedFiles: `[]`.
- Markdown scan — 30 files, no missing local Markdown links;
- active documentation root-relative file-reference scan — 14 files, no missing references;
- Session 3 checklist scan — no open/in-progress/blocked items remain.

Production bundle warning remains non-blocking: about 694.96 kB minified / 177.88 kB gzip because Three.js/GLTFLoader are bundled.

Asset regeneration evidence:

- `pnpm run assets:reactor-props` completed after the material-consolidation work and produced the final reactor prop GLB/preview/source scene;
- `pnpm run assets:player-suit` completed after the runtime staging change and produced identical contract metrics: 7,240 triangles, 11,169 vertices, 599,360 bytes;
- both builders shut down their unique Baku sessions after use.

Filesystem cleanup evidence:

- temporary probe files `tmp-modifier-test.js` and `tmp-iterate-test.js` are absent;
- `tmp/` contains only the intentional staged GLBs under `tmp/baku-authoring/`;
- the earlier corrupted `.ba-export-reactor-props-*` artifact is absent at final verification;
- no `.ba-export-*` artifacts remain under `assets/` or `tmp/`.

## Changed/created files

### Runtime/render code

- `apps/game/src/render/procedural-textures.ts` — modified;
- `apps/game/src/render/reactor-renderer.ts` — modified;
- `apps/game/src/render/reactor-props-glb.ts` — created;
- `apps/game/src/app/solo-mode.ts` — modified;
- `apps/game/src/app/deathmatch-mode.ts` — modified;
- `apps/game/vite.config.ts` — modified.

### Asset authoring/pipeline

- `tools/baku-authoring/scripts/reactor-props.js` — created;
- `tools/baku-authoring/scripts/reactor-props-preview-lighting.js` — created;
- `tools/baku-authoring/build-reactor-props.mjs` — created;
- `tools/baku-authoring/build-player-suit.mjs` — modified for staged runtime export;
- `tools/baku-authoring/README.md` — modified for both current regeneration commands and runtime output layout;
- `package.json` — modified for `assets:reactor-props` and runtime asset check;
- `assets/generated/README.md` — modified for the runtime layout.

### Generated artifacts

Generated artifacts are owned by their build scripts and were not hand-edited:

- `assets/generated/runtime/reactor-props.glb` — created;
- `assets/generated/runtime/player-suit.glb` — regenerated/copied;
- `assets/source/reactor-props.blend` — created;
- `assets/source/player-suit.blend` — regenerated;
- `assets/previews/reactor-props.png` — created;
- `assets/previews/player-suit.png` — regenerated.

### Configuration/hygiene

- `.gitignore` — modified for temporary/generated-runtime hygiene;
- `eslint.config.mjs` — modified for temporary/generated-runtime ignores.

### Documentation

- `docs/WorkSession/ses3/ses3_overview.md` — created/updated;
- `docs/WorkSession/ses3/megaplan.md` — created/updated;
- `docs/WorkSession/ses3/ses3_changes_list.md` — created/updated;
- `docs/WorkSession/ses3/ses3_problems_and_solutions.md` — created;
- `docs/WorkSession/ses3/reactor-solo-visual.png` — created;
- `docs/WorkSession/ses3/ses3_report.md` — this report;
- `docs/technical/architecture.md` — updated;
- `docs/technical/baku-integration.md` — updated;
- `docs/technical/development-plan.md` — updated;
- `docs/code-map.md` — updated;
- `docs/code-index.md` — updated;
- `docs/context-cache.md` — updated;
- `docs/WorkSession/ses_summary.md` — updated at closeout.

## Known limitations / next art decisions

1. Enemies are still primitive cylinder/sphere visual proxies.
2. Powerups are still small octahedron markers.
3. The exit hatch, hard-wall modules and reactor-channel modules have not yet been replaced by generated modular meshes.
4. The browser bundle warning is still unoptimized; code splitting remains deferred.
5. Frame performance is interactive but should be measured with a controlled camera path before further heavy visual complexity.
6. Multiple stale browser preview tabs may remain open from visual verification; closing user-side browser tabs is outside agent control.

## Closeout verdict

Ready for user visual review. Gameplay remains frozen and fully tested; the visual pass is integrated in both modes with procedural fallback and complete verification green.
