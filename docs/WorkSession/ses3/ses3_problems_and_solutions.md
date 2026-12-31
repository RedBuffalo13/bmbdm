# Session 3 problems and solutions

**Date:** 2026-12-22
**Scope:** visual-only reactor material/prop realism pass

## P-01 — strict indexed access in procedural noise

**Context.** `procedural-textures.ts` generates noise through typed arrays and then smooths/samples them by computed indices.

**Symptom.** `pnpm typecheck` failed with TS2532 (`Object is possibly 'undefined'`) at `apps/game/src/render/procedural-textures.ts:52`, `:63`, `:355` and `:371`.

**Cause.** The workspace enables strict indexed access, so even valid `Float32Array` indexing is typed as possibly undefined.

**Solution.** Keep the same math but make the fallback explicit with `?? 0` at the indexed reads. No runtime texture algorithm changed beyond that type-safe fallback.

## P-02 — Baku object join leaves orphan mesh datablocks

**Context.** The first reactor-props export produced many small mesh objects. Before runtime integration it was already clear that every cargo/organic instance would multiply draw calls.

**Symptom.** A controlled Baku join probe showed that `bpy.ops.object.join()` reduced the object count to one but left multiple mesh datablocks (`Cube`, `Cube.001`) in the file as orphans.

**Cause.** Blender object joining merges the selected objects into the active object, but the now-unused mesh datablocks are not automatically purged from the `.blend` data model.

**Solution.** Do not rely on datablock cleanup for the runtime export. Instead, in `tools/baku-authoring/scripts/reactor-props.js:167-205`, apply bevel modifiers first and join each prop root by material group. The GLB export fell from 81 nodes / 76 meshes to 22 nodes / 17 meshes while keeping the same visual geometry and material separation. The export remained within budget: 11,084 triangles, 17,008 vertices, 901,304 bytes.

## P-03 — per-instance GLB geometry cloning wasted memory

**Context.** The initial runtime integration cloned every prop instance's geometry so destruction could safely dispose it.

**Symptom.** DeathMatch browser measurements before ownership cleanup were around 55 MB JS heap after GLB loading. The same mesh data was duplicated for every cargo/organic blocker instance.

**Cause.** `reactor-props-glb.ts` cloned geometry for every instantiated prop even though all instances of a template are immutable and share the renderer lifetime.

**Solution.** Share template geometry deliberately. `apps/game/src/render/reactor-props-glb.ts:40-59` marks instantiated meshes with `userData.sharedPropGeometry`; `apps/game/src/render/reactor-renderer.ts:91-97` skips those geometries during ordinary scene-object disposal. Procedural fallback geometry remains per-instance and disposable. Later DeathMatch measurements showed roughly 30–36 MB JS heap in the tested view.

## P-04 — realistic textures initially rendered too dark

**Context.** The first upgraded material pass used dark procedural color textures multiplied by tinted material colors and low ambient lighting.

**Symptom.** Browser screenshots were atmospheric but wall/floor/prop detail was mostly invisible; the scene read as nearly black rather than detailed horror-realism.

**Cause.** In Three.js the texture is multiplied by material color, so non-white tints darkened already dark albedo textures a second time. Flashlight/ambient/exposure were also conservative.

**Solution.** Set textured material colors to white in `apps/game/src/render/reactor-renderer.ts:286-345`, raised tone exposure to `1.22` at `:154`, increased flashlight intensity/angle at `:422`, and moderately raised hemisphere/ambient fill at `:437-438`. The result remains dark and foggy but panel seams, rivets, cargo faces and organic highlights are visible in the captured evidence (`docs/WorkSession/ses3/reactor-solo-visual.png`).

## P-05 — explosion planes looked like solid flat squares

**Context.** Blast/explosion rendering originally used flat transparent planes with uniform opacity.

**Symptom.** During a browser bomb smoke test the explosion tiles read as large opaque pale rectangles. They were readable but visually closer to UI overlays than plasma/energy in the reactor.

**Cause.** One uniform `MeshBasicMaterial` plane per tile had no alpha falloff, texture structure or vertical volume.

**Solution.** Add `createPlasmaBlastTexture` at `apps/game/src/render/procedural-textures.ts:340-420`, use it for both preview and explosion materials in `reactor-renderer.ts:352-378`, and add low-opacity vertical plasma curtains in `reactor-renderer.ts:695-711`. Preview opacity was deliberately kept high enough for blast-lane readability; gameplay tiles and propagation logic were not touched.

## P-06 — DeathMatch frame cost remained view-dependent

**Context.** The 26×22 DeathMatch arena contains many hard wall blocks and destructible props. Early measurements after GLB integration were about 62 FPS in one view, while later optimized-view measurements varied from about 71 to 93 FPS.

**Symptom.** Frame rate varied substantially by browser view, server state and object visibility; the measurements were not stable enough to attribute every change to one cause.

**Cause.** The scene had many separate hard-wall meshes and prop instances, and browser measurements are noisy because other preview tabs/server processes remain live.

**Solution.** Two independent cost reductions were kept because they reduce object/geometry work without changing visuals or gameplay: material-group GLB mesh consolidation (P-02) and one `InstancedMesh` for static hard blocks at `apps/game/src/render/reactor-renderer.ts:504-557`, including an explicit bounding-sphere computation at `:552`. Final spot measurement in a live DeathMatch view was about **71 FPS / 35.7 MB heap**; earlier post-sharing measurements were about **72.7 FPS / 30.1 MB heap** and **92 FPS / 48 MB heap**, so the honest closeout reports a range rather than a single causal number.

## P-07 — Baku temporary export artifact corrupted the generated-asset public root

**Context.** Initially `apps/game/vite.config.ts` used all of `assets/generated` as the Vite public directory and Baku wrote GLB outputs directly there.

**Symptom.** Production build failed with `EPERM: operation not permitted, scandir ... assets/generated/.ba-export-reactor-props-f7c299768f383e5d`. The directory could not be listed, moved or removed even though the owning Baku process had exited.

**Cause.** A Baku/Blender temporary export directory remained in the public asset root on the exFAT workspace and appears corrupted or locked at filesystem level. The exact low-level cause could not be proven from user space; the important architectural defect was that temporary export artifacts were inside the runtime public directory at all.

**Solution.** Isolate curated runtime assets:

- Vite now uses only `assets/generated/runtime` (`apps/game/vite.config.ts:5`).
- `pnpm run assets:check` scans only that runtime directory (`package.json`).
- player-suit and reactor-props builders export first into `tmp/baku-authoring/`, then copy validated GLBs into `assets/generated/runtime/` (`tools/baku-authoring/build-reactor-props.mjs:11-13,39-46,70-85`; `tools/baku-authoring/build-player-suit.mjs:11-13,39-46,70-85`).
- `tmp/` is ignored by lint/git hygiene rules.

The inaccessible directory `assets/generated/.ba-export-reactor-props-f7c299768f383e5d` was absent by final verification (`test -e` returned absent), and no `.ba-export-*` artifacts remained under `assets/` or `tmp/`. The runtime boundary remains necessary because the temporary artifact did previously corrupt the public root and block production asset copying.

## P-08 — browser visual smoke could not use real pointer lock

**Context.** Browser automation needed to validate bomb/blast visuals inside solo mode.

**Symptom.** Synthetic clicks did not acquire real pointer lock, so the simulation remained paused.

**Cause.** Pointer lock is a user-gesture/browser-security feature and is not reliably granted to automation.

**Solution.** For visual-only smoke, the test temporarily defined `document.pointerLockElement` in the page context and dispatched synthetic keyboard events. This never changed production input code. A second lesson was that navigating to the same SPA URL can preserve dead state; cache-busting query parameters such as `visual=final` were used for fresh runs.

## P-09 — fallback soft-block geometry prototypes were never disposed

**Context.** Final self-review inspected the ownership path for procedural fallback visuals after the GLB shared-geometry fix.

**Symptom.** `createStaticBlocks` allocated prototype `BoxGeometry`/`IcosahedronGeometry` objects and then cloned them for every fallback soft-block mesh, but the prototype geometries themselves were never added to the scene or disposed.

**Cause.** The implementation used a clone-per-instance pattern to avoid sharing geometry across independently destroyed soft blocks, but did not complete the ownership lifecycle for the temporary prototype geometries. The leak was small per rebuild, yet repeated solo restarts or scene rebuilds could accumulate unused GPU geometry.

**Solution.** Remove the prototype/cloning layer entirely. Each procedural fallback mesh now constructs exactly the geometry it owns inline in `apps/game/src/render/reactor-renderer.ts:526-531`; normal `disposeObject` cleanup remains sufficient when a block is destroyed or the scene rebuilds. GLB props still intentionally share template geometry through the marked ownership path.
