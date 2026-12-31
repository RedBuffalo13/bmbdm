# Session 4 problems and solutions

**Date:** 2026-12-22
**Scope:** detailed player-suit and creature asset pipelines, GLB runtime integration, browser verification

## P-01 — detailed suit bevels produced invalid exported geometry

**Context:** the first denser hard-surface suit export added many small beveled boxes/cylinders.

**Symptom:** geometry QA reported non-manifold edges and degenerate triangles across consolidated suit meshes.

**Cause:** fixed bevel widths were too large for thin armor strips and small cylindrical details. Blender's bevel modifier collapsed or inverted tiny faces instead of producing meaningful edge highlights.

**Solution:** clamp bevel width relative to the object's smallest dimensions in `tools/baku-authoring/scripts/player-suit.js:129` and `tools/baku-authoring/scripts/player-suit.js:150`. Thin parts now receive a smaller valid bevel instead of an invalid fixed-width bevel. Subsequent exports passed geometry QA with zero degenerate triangles/non-manifold edges.

## P-02 — Blender procedural texture nodes were not a portable GLB contract

**Context:** both the suit and creature pack needed surface grime/organic variation without external texture files.

**Symptom:** material color detail did not reliably survive glTF export when expressed as arbitrary Blender shader-node structure; bump-node detail was explicitly not exportable.

**Cause:** glTF supports a constrained material model. It does not preserve arbitrary Blender procedural shader graphs or Blender-specific bump-node setups.

**Solution:** generate deterministic pixel data directly through `D.images.new`, write pixels in the authoring script, call `image.pack()`, and connect the resulting image as a simple base-color texture. The working pattern lives in `tools/baku-authoring/scripts/player-suit.js:39` and `tools/baku-authoring/scripts/reactor-creatures.js:39`. Surface relief remains geometric/roughness-based rather than relying on non-portable bump export.

## P-03 — Baku GPU render worker occasionally disconnected

**Context:** suit/creature builds render preview frames through the external Baku Blender worker.

**Symptom:** one preview render failed with Windows socket error `os error 10054`.

**Cause:** transient external-worker disconnect, not a scene-generation error. The same scene rebuilt successfully on retry.

**Solution:** treat this as retryable infrastructure failure, rerun the owning build command, and keep the final verification tied to the successful completed build rather than the failed attempt.

## P-04 — creature asset scale did not initially respect corridor readability

**Context:** the generated creature pack was authored for visual detail before final gameplay-scale normalization.

**Symptom:** browser measurement showed raw creature bounds that were either too wide for comfortable 2 m corridor readability or too small/large relative to the intended enemy role.

**Cause:** Blender authoring proportions and preview lineup scale were not the same contract as in-game lane scale. `CreatureBroodmass` also carries a root preview scale, making direct visual comparison misleading.

**Solution:** normalize runtime instances in `apps/game/src/render/reactor-creatures-glb.ts:23`: shambler uses `0.82`, crawler uses `0.68`. Final measured runtime bounds were approximately 1.386×1.151×1.520 m for shambler and 1.826×0.597×1.808 m for crawler. The broodmass remains asset-only and therefore has no live gameplay normalization yet.

## P-05 — scale was initially applied to the shared GLB template

**Context:** runtime creature instances clone shared template geometry to avoid per-enemy asset duplication.

**Symptom:** the first normalization implementation mutated the template scale before cloning.

**Cause:** the operation was harmless for the current 1:1 type-to-template mapping, but it made template state order-dependent and fragile if future code reused a template differently.

**Solution:** apply scale to the cloned instance in `apps/game/src/render/reactor-creatures-glb.ts:54`, leaving the loaded template unchanged. Template geometry remains shared intentionally; transform state is per instance.

## P-06 — creature orientation needed mathematical confirmation

**Context:** Blender authoring uses positive local Y for facial/front detail, while the browser renderer rotates enemies from logical movement direction.

**Symptom:** visual inspection alone could not prove whether eyes/mouth faced the movement direction after glTF axis conversion.

**Cause:** Blender, glTF and Three.js use different axis conventions. The correct mapping must be verified rather than assumed.

**Solution:** browser measurement showed pupil/front detail biased toward negative Z after GLB loading. The renderer's rotation formula at `apps/game/src/render/reactor-renderer.ts:760` is the correct rotation for a model whose forward direction is negative Z. This confirmed the orientation contract without changing gameplay movement code.

## P-07 — preview lighting initially hid creature shapes

**Context:** the first creature preview render was intended as user-facing art evidence.

**Symptom:** dark flesh, slime and floor contact were difficult to read; the broodmass especially disappeared into the background.

**Cause:** the original preview lighting rig lacked a floor/world separation and sufficient fill/rim lights for dark organic materials.

**Solution:** extend `tools/baku-authoring/scripts/reactor-creatures-preview-lighting.js` with a floor plane, world color and five colored lights. The final preview is readable enough for shape/material inspection while still preserving horror contrast.

## P-08 — mouth and slime silhouettes needed iteration

**Context:** user-facing quality required organic horror rather than simple cartoon/proxy shapes.

**Symptom:** the simple creature's continuous lips visually read as a horizontal object in front of the mouth, and the slime's pointed pseudopods initially read almost like turtle legs.

**Cause:** the lip primitives were too far forward and too continuous, while slime pseudopod paths descended like limbs instead of spreading as low flowing trails.

**Solution:** move lip primitives backward/thin them in `tools/baku-authoring/scripts/reactor-creatures.js`, lower and spread slime pseudopod paths, and add asymmetric raised slime blisters. The final preview remains stylized procedural art, but the creature family now reads as organic mass/tentacles/eyes/slime rather than primitive cylinders or spheres.

## P-09 — lint caught dead suit-generator surface

**Context:** the suit generator evolved through several geometry passes.

**Symptom:** final `pnpm lint` failed because `cone` was defined but unused in `tools/baku-authoring/scripts/player-suit.js`.

**Cause:** an earlier design used cone primitives; later detailed armor construction no longer called the helper.

**Solution:** remove the unused helper instead of suppressing lint. Final lint passes.

## P-10 — creature material validation initially omitted part of the authored contract

**Context:** the creature GLB has fourteen meaningful material families, including bone, mouth, dark flesh, dark slime and egg glow.

**Symptom:** the runtime loader initially validated only the materials needed by the first integration path, not the full authored contract.

**Cause:** validation followed immediate runtime consumption rather than the asset contract documented for future broodmass use.

**Solution:** expand `REQUIRED_MATERIALS` in `apps/game/src/render/reactor-creatures-glb.ts:6` to cover all fourteen material families. A browser contract probe after the change loaded the GLB successfully and instantiated both live creature types.

## P-11 — white suit armor initially read too dark in inspection evidence

**Context:** the multiplayer identity contract requires a white/off-white suit with colored accent strips, even inside a dark horror game.

**Symptom:** the first detailed suit preview read as dark gunmetal/brown rather than a white pressure suit, especially on chest and helmet armor.

**Cause:** the procedural armor albedo clustered around mid-gray and the preview lighting rig was too weak for reliable material inspection. The in-game flashlight also did not make the generated preview evidence representative.

**Solution:** brighten the armor texture generation in `tools/baku-authoring/scripts/player-suit.js` while preserving grime/scratch variation, and increase the key/fill/rim intensity in `tools/baku-authoring/scripts/player-suit-preview-lighting.js`. The final preview reads as off-white armored plating with dark joints and cyan accent strips. The final GLB probe confirmed textured `SuitWhite`, `SuitArmorShadow`, `SuitJoint`, `SuitBoot` and `SuitMetal` materials.
