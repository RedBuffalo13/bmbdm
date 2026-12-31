# Session 8 megaplan — player-suit and creature realism pass

**Date:** 2026-12-26
**Scope:** materials, geometry and in-engine lighting for the player suit and creatures

## Phase D — baseline and backup

- [x] Measure the current texture sizes, material inputs, geometry sources and engine lighting.
- [x] Probe Baku capabilities in a throwaway session.
- [x] Copy the current runtime GLBs and previews to `tmp/ses8-baseline/`.

## Phase A — scanned material sourcing

- [x] Search official CC0 sources for fabric, painted metal, rubber and organic surface sets.
- [x] Verify license and archive contents before extraction; record source URLs and checksums.
- [x] Stop the search if no fitting set is found within the bounded attempt; keep the pass procedural. — contingency never triggered: fitting CC0 sets were found for every target surface.

## Phase E — engine lighting

- [x] Add an environment map so reflective materials have something to reflect.
- [x] Raise flashlight shadow resolution and measure the frame-time cost.
- [x] Keep gameplay state, camera position and simulation untouched. — held for the original realism scope; sprint mode was added later by explicit user request.

## Phase S — player suit

- [x] Unwrap consolidated suit meshes with consistent texel density.
- [x] Build 1024–2048 px color, normal, roughness/metallic and occlusion maps per suit material.
- [x] Add fabric sheen and visor clearcoat where the exporter supports them. — fabric sheen implemented; clearcoat is not carried by this export path.
- [x] Refine geometry: smoother fabric forms and higher segment counts without changing the silhouette contract.
- [x] Keep the 17-bone rig, skin weights, `HelmetAssembly`, `SuitAccent` and `SuitVisor` behavior.

## Phase C — creatures

- [x] Build 1024 px color, normal, roughness/metallic and occlusion maps for flesh, membrane, bone, eye and slime materials.
- [x] Rebuild creature bodies as continuous remeshed surfaces, keeping the three roots and all material names.
- [x] Confirm the broodmass stays asset-only and no creature gameplay behavior changes.

## Phase V — verification

- [x] GLB structure validation: bones, skins, materials, texture maps, extensions, triangle counts and bytes.
- [x] `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm run assets:check`.
- [x] Browser smoke: assets load, suit and creatures render, first-person view stays clear. — verified through headless-Chrome menu/solo/deathmatch screenshots; public plain-HTTP browser smoke is blocked by the browser itself, assets verified by direct probes instead.
- [ ] Frame-time spot check compared with the Session 5 baseline.
- [x] Render multi-view previews and hand them to the user for visual review.

## File plan

| File | Action |
|---|---|
| `tools/baku-authoring/scripts/player-suit.js` | UV unwrap, PBR maps, material inputs, geometry refinement |
| `tools/baku-authoring/scripts/reactor-creatures.js` | PBR maps, continuous bodies |
| `tools/baku-authoring/build-*.mjs` | only if export or preview steps need new arguments |
| `apps/game/src/render/reactor-renderer.ts` | environment map, shadow resolution |
| `apps/game/src/render/player-suit-glb.ts`, `apps/game/src/render/reactor-creatures-glb.ts` | only if new material features need runtime handling |
| `assets/generated/runtime/*.glb`, `assets/previews/*.png` | regenerated outputs |
| `docs/context-cache.md`, `docs/code-map.md`, `docs/code-index.md` | live documentation |

## Acceptance gates

- Runtime GLB contracts load in the existing loaders without contract errors.
- The project checks pass.
- Frame time stays within the range the user accepts after the user sees the numbers.
- The user reviews the previews before the result is described as an improvement.
- The public server is not redeployed unless the user asks.


## Session extension — user review follow-ups (2026-12-27)

### Phase AN — suit anatomy rework

- [x] Hands: continuous voxel-remeshed gloves — four fingers of varied length, fan spread, staggered knuckles, thumb; enlarged 1.2x in pass 2.
- [x] Boots: continuous anatomical last — heel cup, ankle shaft, vamp, toe box.
- [x] Limbs: organic muscle-informed armor forms — deltoid/bicep upper arm, tapering forearm, quad-mass thigh, calf-belly shin.
- [x] Torso pass 2-3: waist taper, pulled-back abdomen plates, progressive V-taper, glute mass.
- [x] Decimate modifier (0.55) after remesh+smooth to bound triangle count (68.8k tris final).
- [ ] User verdict on the final palm-to-thigh hand orientation — still pending at session close.

### Phase PI — powerup pictograms

- [x] Canvas-drawn pictogram sprites floating above pickup crystals: bomb (bomb-capacity), flame (blast-range), lightning bolt (speed).
- [x] Wired into renderer as billboarded sprite child; validated in standalone three.js harness.

### Phase RN — randomized map population

- [x] `packages/maps/src/randomize.ts`: seeded placement generator keeping counts/type multisets, respecting validator distance rules (Manhattan 3 solo / 5 deathmatch).
- [x] Solo mode re-rolls population every reset; deathmatch server re-rolls every round.
- [x] 12 new vitest cases: determinism, validity across 40 seeds per map, multiset preservation, spawn distance, exit-tile exclusion.

### Phase IN — input methods

- [x] `InputSource` abstraction; PointerLockInput refactored onto it.
- [x] GamepadInput: left stick move, right stick look, A/RT bomb, Start restart.
- [x] TouchInput: floating left-half virtual stick, right-half look drag, bomb + restart buttons.
- [x] Menu controls selector (keyboard/gamepad/touch) with mobile default detection and localStorage persistence.
- [~] Real-hardware validation: gamepad confirmed working by the user; touch still untested on hardware.

## Round 2 — user review follow-ups (2026-12-27, second pass)

### Phase AN2 — suit anatomy fixes

- [x] Glove detachment: cuff now flares over the forearm bracer bottom (overlap guaranteed by construction); glove authored at final scale, post-hoc pivot scaling removed.
- [x] Finger merge: spread widened beyond twice the voxel diagonal, glove voxel size 0.007 -> 0.004; four distinct digits render.
- [x] Glute ball: single sphere replaced by a continuous voxel-remeshed pelvis — core mass plus two glute lobes merged into one organic form.

### Phase RN2 — layout randomization

- [x] Root cause of "same obstacles": only positions were randomized before; the soft-block layout itself was static.
- [x] `randomizeSoftLayout`: re-scatters the c/o soft-block multiset over interior tiles, preserving hard lattice, spawn markers, spawn safety zones (Manhattan 2).
- [x] Exit tile now hides under a random soft block per run (classic Bomberman behavior).
- [x] Validate-and-retry loop (40 attempts) against the full map validator; fallback to original layout only if the budget is exhausted.
- [x] 5 new/updated vitest cases: layout variance, multiset + hard-tile invariance, spawn-zone safety, exit mobility/softness, powerup-exit separation. 22/22 maps tests pass.
- [ ] Deathmatch layout randomization — deliberately out of scope (fairness symmetry question); positions still randomize per round.

## Round 3 — orientation fix, sprint mode and redeploy (2026-12-27, third pass)

### Phase AN3 — hand orientation

- [x] Palm orientation corrected: fingers now fan in the palm plane (Y), palms face the thighs; thumbs anterior; relaxed cluster instead of splayed fan; finger bases embedded deep in the knuckle mass.
- [x] GloveBackPlate moved to the outer (dorsal) side to match.

### Phase SP — sprint mode

- [x] `sprintSpeedMultiplier: 1.45` in CLASSIC_RULESET; PlayerInput.sprint plumbed through solo and deathmatch simulations.
- [x] Wire protocol v2: input messages carry sprint; NET_PROTOCOL_VERSION bumped; validation strict.
- [x] Server: deathmatch-room stores and forwards sprint; stale inputs drop sprint with movement.
- [x] Client: keyboard Shift, gamepad LB/L3, touch stick-to-edge; local motion predictor applies the multiplier (no rubber-banding).
- [x] Menu controls hint line per input kind.
- [x] Sprint displacement test in game-core (ratio vs multiplier).

### Phase DP — redeploy

- [x] Full chain green: typecheck 0 errors, lint clean, 68/68 tests, build, assets:check.
- [x] `pnpm package:deploy` artifact uploaded with SHA-256 verification and pinned host key.
- [x] Timestamped backup of previous deployment; systemd restart; service active.
- [x] Public verification: health protocolVersion 2, WS sprint input accepted with movement confirmed, all GLB/bundle assets 200 with gzip.

## Round 4 — deployment automation and documentation closeout (2026-12-30)

### Phase DA — permanent deployment script

- [x] `scripts/deploy-upload.py`: paramiko SFTP upload, credentials from `docs/creds/server.cred` (never printed), pinned ssh-ed25519 host key fingerprint, upload retries, local+remote SHA-256 verification, timestamped `/opt/bmbdm-prev-*` backup rotation, systemd restart, loopback health validation.
- [x] `pnpm deploy` (package + upload) and `pnpm deploy:upload` commands in the root manifest.
- [x] Live end-to-end validation run: identical artifact re-deployed cleanly, backup at `/opt/bmbdm-prev-20261230-190404`, health `protocolVersion: 2`.

### Phase DC — documentation actualization

- [x] `docs/context-cache.md` v2.5 -> v3.0: protocol v2, sprint/controls table, randomization, input abstraction, current asset sizes, verification snapshot, next-session pointers.
- [x] `docs/code-map.md` / `docs/code-index.md` v2.5 -> v3.0: input module rows, randomize.ts symbols, deploy commands, test counts.
- [x] Session index entry for ses8; this megaplan's stale checkboxes reconciled.
