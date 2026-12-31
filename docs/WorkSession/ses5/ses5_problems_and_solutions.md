# Session 5 problems and solutions

**Date:** 2026-12-22
**Scope:** player-suit visual/animation pipeline only

## P-01 — Baku keyframed animation export was unreliable

**Context:** the first architecture probe attempted to author Blender actions/keyframes through Baku so locomotion could ship as baked GLB animation clips.

**Symptom:** keyframe insertion hit RNA/binding failures, and even successful armature exports contained no exported animation clips.

**Cause:** the current Baku/Psychoscript surface is sufficient for scene, mesh, armature and export authoring, but does not expose a reliable keyframed-action workflow for this use case.

**Solution:** keep the GLB as a skinned rig plus bind weights and drive locomotion procedurally in Three.js. The frozen contract is recorded in `docs/WorkSession/ses5/ses5_rig_contract.md`; the runtime animator is `apps/game/src/render/player-suit-model.ts:277`.

## P-02 — first skinned export failed geometry QA

**Context:** the first detailed skinned suit export was generated through `tools/baku-authoring/build-player-suit.mjs`.

**Symptom:** export QA reported degenerate triangles and non-manifold edges even though the GLB existed.

**Cause:** very small helmet/metal detail geometry collapsed during bevel/modifier evaluation. Material-separated pieces also made boundary-edge output noisy, hiding the real defects.

**Solution:** rebuild the small-detail geometry with dimension-aware bevels and simpler valid shapes, then consolidate rigid detail by material. Consolidation/export is in `tools/baku-authoring/scripts/player-suit.js:379` and `tools/baku-authoring/scripts/player-suit.js:655`. Final export QA reports zero degenerate triangles and zero non-manifold edges.

## P-03 — naive skinned-mesh cloning shared skeleton state

**Context:** multiple player instances need independent pose state while sharing immutable GLB geometry.

**Symptom:** plain `Object3D.clone(true)` is unsafe for skinned meshes because cloned mesh objects can retain skeleton/bone references to the source hierarchy.

**Cause:** skinned meshes depend on object identity relationships that the generic object clone does not reconstruct.

**Solution:** instantiate through `three/examples/jsm/utils/SkeletonUtils.js`, then clone materials per player while intentionally sharing immutable geometry. The implementation is `apps/game/src/render/player-suit-glb.ts:3`, `apps/game/src/render/player-suit-glb.ts:34` and `apps/game/src/render/player-suit-glb.ts:133`. Renderer disposal skips shared suit geometry but disposes per-player materials in `apps/game/src/render/reactor-renderer.ts:102`.

## P-04 — exported material skins duplicated equivalent skeletons

**Context:** the exporter produces ten skinned material meshes, each with its own glTF skin entry even though all entries reference the same 17 bones and identical inverse-bind matrices.

**Symptom:** after SkeletonUtils cloning, every player instance carried ten equivalent `Skeleton` objects. Browser inspection confirmed ten skinned meshes per suit; isolated locomotion measurement was lower before consolidation.

**Cause:** SkeletonUtils correctly clones each skin independently, but the asset's material-consolidation pattern creates redundant skin records.

**Solution:** compare bone order and inverse-bind matrices, then bind compatible skinned meshes to one shared skeleton per player instance. The guard and rebinding are `apps/game/src/render/player-suit-glb.ts:77` and `apps/game/src/render/player-suit-glb.ts:93`. Final browser integration evidence: two GLB suits each had ten skinned meshes and one unique skeleton.

## P-05 — browser GLTFLoader sometimes received the SPA HTML fallback during regeneration

**Context:** the build script removes/replaces the runtime GLB while a dev server may already be open.

**Symptom:** GLTFLoader occasionally failed with `Unexpected token '<', "<!doctype"...`.

**Cause:** during the short regeneration window, `/player-suit.glb` did not exist and Vite returned the HTML application fallback. This was an operational race, not evidence of a corrupt final GLB.

**Solution:** treat browser evidence gathered during regeneration as invalid and hard-refresh only after asset generation completes. Final evidence used a fresh DeathMatch page after export; resource timing showed `/player-suit.glb` decoded at exactly 2,063,096 bytes.

## P-06 — running Vite server kept the runtime GLB locked on Windows

**Context:** after the final silhouette pass, the Baku export succeeded in `tmp/baku-authoring/` but the owning build script failed before preview rendering.

**Symptom:** `copyFileSync` raised `EPERM` when copying the staged GLB over `assets/generated/runtime/player-suit.glb`. The old file could not be removed, renamed or appended while the dev server was running.

**Cause:** the Vite process serving/watching the external `assets/generated/runtime` public directory kept the existing GLB occupied on Windows. Removing the file therefore left it in a delete-pending/in-use state, and the replacement copy could not acquire the same path.

**Solution:** ignore curated runtime GLBs in the Vite file watcher through `server.watch.ignored` in `apps/game/vite.config.ts`; public serving remains enabled, but asset replacement no longer depends on watcher behavior. After restarting the dev server, asset regeneration completed while the server was running and `/player-suit.glb` served the new artifact.

## P-07 — procedural normal maps exported black or not at all

**Context:** the realism pass needed portable normal textures for fabric weave, armor wear, rubber and metal surface relief.

**Symptom:** a Blender `ShaderNodeBump` wiring pass produced no glTF `normalTexture` entries. A later explicit normal-map pass produced texture entries, but the embedded normal PNGs were nearly black while albedo textures were valid.

**Cause:** arbitrary Blender bump-node wiring is not a portable glTF normal-map contract through this pipeline. The explicit image path is also ordering-sensitive: the final working generator marks normal images as `Non-Color` before assigning pixels and packing them.

**Solution:** generate tangent-style normal images directly from procedural height noise, wire them through `ShaderNodeNormalMap`, and set `image.colorspace_settings.name = "Non-Color"` before pixel upload/packing in `tools/baku-authoring/scripts/player-suit.js:68`. Final GLB validation shows normal textures on `SuitArmorShadow`, `SuitBoot`, `SuitJoint`, `SuitMetal`, `SuitWhite` and `SuitFabric`; normal strengths were then reduced to the final values in `tools/baku-authoring/scripts/player-suit.js:168`.

## P-08 — detailed suit obstructed the local first-person view

**Context:** isolated suit harnesses validated the model from outside, but the final DeathMatch smoke was the first check to inspect the exact first-person camera view after the density/hose pass.

**Symptom:** large shoulder/body surfaces occupied the lower forward view. Enabling backface culling removed the largest interior surface but did not fully clear compact shoulder geometry; a 0.10 m backward offset still left visible obstruction.

**Cause:** suit materials were exported double-sided, so interior faces of closed geometry rendered from the camera. In addition, the camera sits at the logical player center while the compact Bomberman-inspired suit has exaggerated shoulder/body volume close to eye height.

**Solution:** enable Blender backface culling in `tools/baku-authoring/scripts/player-suit.js:1` and move only the local player's visual suit 0.18 m backward in `apps/game/src/render/reactor-renderer.ts:273`. Remote suits remain at authoritative positions, gameplay state is unchanged, and final in-game inspection shows a clear forward view.
