# Work session summary

Master index of bounded work sessions. Session folders carry the detailed evidence; this index is the navigation surface for future sessions.

## ses1 — project restart and FPS horror Bomberman foundation

**Date:** 2026-12-21
**Folder:** `docs/WorkSession/ses1/`
**Status:** closed

### Rationale

The previous multiplayer/Web3 isometric Bomberman scaffold was deliberately abandoned. The user approved an irreversible restart toward a browser-first single-player first-person horror Bomberman prototype set in a molten reactor service deck, with Baku available only as an external offline Blender authoring utility.

### What was done

1. Audited Baku `v0.7.5` as untrusted external content, verified the signed checksum and Authenticode signatures, installed the portable release at `F:\Baku`, and smoke-tested a no-default-extensions Blender session.
2. Removed the old implementation without an archive after explicit user confirmation, preserving the approved harness/settings and restart-staging records.
3. Promoted restart documentation into `docs/game-design/`, `docs/technical/`, and `docs/restart/`; marked `restart-staging/` as a superseded historical snapshot.
4. Updated `AGENTS.md` and `WORKRULES.md` for the single-player browser project, external Baku boundary, exFAT/pnpm constraints, verification commands, and inactive multiplayer/Web3 specialization roles.
5. Created the pnpm workspace with `apps/game`, `packages/game-core`, `packages/maps`, `tools/asset-pipeline`, and `tools/baku-authoring`.
6. Implemented the deterministic 30 Hz classic-rules core: continuous movement, timed bombs, pass-through/solidification, cardinal blasts, soft-block destruction, chain reactions, hidden powerups, enemy contact/blast death, hidden exit, hostile-clear unlock, timeout pressure spawns, exit relock and victory/defeat events.
7. Implemented and validated the first 13×11 molten reactor service deck map, including structural validation, destructible reachability and an integration test proving the first bomb has a survivable escape lane.
8. Implemented the browser first-person slice: pointer-lock WASD/mouse controls, fixed-timestep loop, pause while unlocked, procedural industrial/organic materials, ceilinged reactor geometry, flashlight, molten lighting/fog, blast-lane floor projection, enemies, powerups, exit, HUD and procedural WebAudio.
9. Created asset source/generated boundaries and the asset-inventory CLI shell without making Baku a runtime dependency.
10. Created live navigation documentation in `docs/code-map.md`, `docs/code-index.md`, and `docs/context-cache.md`.

### Result

Closed successfully. Final verification:

- `pnpm build` — exit 0;
- `pnpm lint` — exit 0;
- `pnpm typecheck` — exit 0;
- `pnpm test` — exit 0, 3 test files / 19 tests passed;
- Markdown scan — 22 files, 0 missing local links;
- browser smoke — `http://localhost:5173/` returned HTTP 200 and rendered the scene/HUD;
- final visual evidence — `docs/WorkSession/ses1/reactor-first-slice.png`;
- observed preview performance — about 143 fps and 22 MB JS heap.

Non-blocking known warning: the first production bundle is about 576 kB minified / 146 kB gzip because Three.js is bundled; optimization is deferred.

### Main session files

- `docs/WorkSession/ses1/ses1_overview.md`
- `docs/WorkSession/ses1/megaplan.md`
- `docs/WorkSession/ses1/ses1_changes_list.md`
- `docs/WorkSession/ses1/ses1_problems_and_solutions.md`
- `docs/WorkSession/ses1/ses1_report.md`
- `docs/WorkSession/ses1/reactor-first-slice.png`

### Next starting point

Playtest the browser slice with the user before adding final art. Tune movement feel, darkness, blast readability, audio and difficulty first; only then begin Baku-authored replacement assets.

## ses2 — multiplayer DeathMatch and player-suit models

**Date:** 2026-12-21/22
**Folder:** `docs/WorkSession/ses2/`
**Status:** closed

### Rationale

The user completed the Session 1 solo level and approved restoring multiplayer as a 1–4 player DeathMatch with recurring monster hazards, a four-times-area arena, full respawn until the timer, player-kill frag scoring and colored white-suit player identities.

### What was done

1. Documented the confirmed DeathMatch rules and authoritative network architecture.
2. Implemented deterministic `DeathmatchSimulation` with player slots, bomb ownership, respawn, spawn protection, frag attribution, deaths, round results and monster respawning.
3. Implemented and validated the symmetric 26×22 `REACTOR_DEATHMATCH_ARENA_V0` with four spawns, eight monster spawns and twelve hidden powerups.
4. Created `packages/net-protocol` with versioned strict JSON wire contracts and validation.
5. Created `apps/server`, an authoritative Node.js WebSocket server with `/health`, `/ws`, one four-slot room, input sequencing, one-shot bomb semantics, rate/size limits, 30 Hz simulation and 10 Hz snapshots.
6. Reworked the browser app into solo/DeathMatch modes; implemented DeathMatch socket, input cadence, interpolation, lightweight prediction, scoreboard/timer/respawn/result HUD and connection states.
7. Generalized the Three.js renderer for multiplayer suits; added procedural suit fallback, per-slot accent colors and GLB loading/recoloring.
8. Created the repeatable Baku player-suit pipeline; `pnpm run assets:player-suit` regenerates `.blend`, `.glb` and preview outputs with geometry QA.
9. Integrated the resulting GLB suit in the browser with contract validation and procedural fallback.
10. Fixed per-instance GLB suit resource ownership so removing one player cannot dispose shared geometry still used by others.
11. Updated harness/project facts, live code map/index/context cache, architecture, development plan and Baku integration docs.

### Result

Closed successfully. Final verification:

- `pnpm build` — exit 0;
- `pnpm lint` — exit 0;
- `pnpm typecheck` — exit 0;
- `pnpm test` — exit 0, 7 test files / 50 tests passed;
- `pnpm run assets:check` — exit 0, `unsupportedFiles: []`;
- live server smoke — `/health` plus WebSocket welcome/snapshot flow verified;
- browser DeathMatch smoke — two browser clients plus a temporary protocol navigation bot; the bot traversed the arena, died/respawned, reached its target, and its violet GLB suit was visible from another client;
- manual user smoke — the user played a two-player DeathMatch session and confirmed it works;
- suit export — 7,240 triangles, 11,169 vertices, about 597 kB, no degenerate/non-manifold geometry.

Non-blocking known warning: browser bundle about 686 kB minified / 175 kB gzip because Three.js/GLTFLoader are bundled. Prediction is lightweight correction smoothing rather than full rollback/replay. Public internet deployment is not yet performed.

### Main session files

- `docs/WorkSession/ses2/ses2_overview.md`
- `docs/WorkSession/ses2/megaplan.md`
- `docs/WorkSession/ses2/ses2_changes_list.md`
- `docs/WorkSession/ses2/ses2_problems_and_solutions.md`
- `docs/WorkSession/ses2/ses2_report.md`
- `assets/previews/player-suit.png`

### Next starting point

Collect detailed feedback from larger 3–4 player DeathMatch sessions; the first user-run two-player playtest already works. Measure real snapshot payload/frame cost and tune movement feel, bomb readability, suit silhouette, monster pressure and arena balance before adding rollback netcode, more Baku assets or public hosting.

## ses3 — realistic reactor materials and Baku prop pack

**Date:** 2026-12-22
**Folder:** `docs/WorkSession/ses3/`
**Status:** closed

### Rationale

The user confirmed that the current gameplay is fully satisfactory and asked to focus on more realistic models and textures. Session 3 therefore improved presentation only, keeping solo/DeathMatch gameplay rules, balance, controls and networking frozen.

### What was done

1. Upgraded deterministic procedural reactor materials with higher-detail floor, ceiling, hard-wall, cargo and organic surfaces.
2. Tuned material response, tone exposure, flashlight, hemisphere/ambient fill and fog visibility while preserving horror contrast and blast readability.
3. Added a generated plasma blast texture and vertical plasma-curtain treatment for active explosions without changing blast gameplay tiles or timings.
4. Created the repeatable Baku reactor-props pipeline with `CargoCrateA/B`, `OrganicBlockA/B` and `PlasmaCharge` roots, material contracts, geometry QA, `.blend` source output and preview rendering.
5. Consolidated each prop root into material-group meshes, reducing the exported GLB from 81 nodes / 76 meshes to 22 nodes / 17 meshes while preserving geometry and materials.
6. Reworked runtime asset layout so GLBs stage in `tmp/baku-authoring/`, copy into `assets/generated/runtime/` only after QA, and Vite serves only the curated runtime directory.
7. Added the browser reactor-prop loader/factory with contract validation, material overrides, procedural fallback and safe shared-template geometry ownership.
8. Integrated GLB cargo, organic blockage and plasma-charge props into solo and DeathMatch renderers.
9. Converted static hard blocks to a single `InstancedMesh` and fixed indexed-access type errors in procedural noise generation.
10. Updated architecture, development-plan, Baku-integration, code-map/index and context-cache documentation.

### Result

Closed successfully. Final verification:

- `pnpm build` — exit 0;
- `pnpm lint` — exit 0;
- `pnpm typecheck` — exit 0;
- `pnpm test` — exit 0, 7 test files / 50 tests passed;
- `pnpm run assets:check` — exit 0 over `assets/generated/runtime`, fileCount 2, totalBytes 1,500,664, `unsupportedFiles: []`;
- browser solo smoke — GLB props visible, bomb/explosion visual smoke passed;
- browser DeathMatch smoke — live server/client rendered with GLB suits and reactor props;
- performance spot checks — solo about 113–141 FPS, DeathMatch about 62–93 FPS depending on view/server state; final live DeathMatch spot check about 71 FPS / 35.7 MB heap; final solo visual-scene spot check about 141 FPS / 24.0 MB heap.

Final reactor-props export: 11,084 triangles, 17,008 vertices, 901,304 bytes, no degenerate/non-manifold geometry. Runtime GLBs total about 1.5 MB. Non-blocking known warning: browser bundle about 695 kB minified / 178 kB gzip because Three.js/GLTFLoader are bundled.

### Main session files

- `docs/WorkSession/ses3/ses3_overview.md`
- `docs/WorkSession/ses3/megaplan.md`
- `docs/WorkSession/ses3/ses3_changes_list.md`
- `docs/WorkSession/ses3/ses3_problems_and_solutions.md`
- `docs/WorkSession/ses3/ses3_report.md`
- `docs/WorkSession/ses3/reactor-solo-visual.png`
- `assets/previews/reactor-props.png`

### Next starting point

Collect user feedback on the new reactor materials/prop pack and explosion treatment. Choose the next art slice deliberately: enemy creature meshes, exit hatch/airlock, wall/rib modules or powerup props. If performance becomes a priority, measure controlled frame time/draw calls rather than relying on variable spot FPS. Do not change gameplay without explicit user direction.

## ses4 — detailed suits and creature models

**Date:** 2026-12-22
**Folder:** `docs/WorkSession/ses4/`
**Status:** closed

### Rationale

The user was satisfied with gameplay and asked for maximum feasible visual quality: a Dead-Space-inspired but still recognizably Bomberman player suit, plus Cronenberg/Akira-like monsters with tentacles, many eyes, asymmetry, neon slime and a future large egg-laying broodmass. Session 4 therefore remained a visual/model session; slime-trail damage, egg-bomb mechanics and broodmass activation were explicitly deferred.

### What was done

1. Rebuilt the repeatable Baku player-suit generator into a detailed hard-surface armored pressure suit with packed procedural grime/rubber/metal textures while preserving pivots, `SuitAccent` recoloring and `SuitVisor` behavior.
2. Fixed small-part bevel collapse through dimension-aware clamping; final suit export is 22,132 triangles, 32,321 vertices, 1,717,924 bytes, with zero degenerate/non-manifold geometry.
3. Created the repeatable three-creature Baku pipeline: `CreatureSimple`, `CreatureSlime` and asset-only `CreatureBroodmass`, with packed organic textures, curved tentacles, eyes, mouth/teeth, slime lobes, egg sacs, veins and bone growths.
4. Final creature export is 28,048 triangles, 23,054 vertices, 1,334,884 bytes, with zero degenerate/non-manifold geometry.
5. Added the browser creature loader/factory with full root/material validation, emissive readability tuning, shared-template geometry ownership and per-instance scale normalization.
6. Integrated `CreatureSimple` as the shambler visual and `CreatureSlime` as the crawler visual in solo and DeathMatch, preserving procedural fallback and all gameplay behavior; `CreatureBroodmass` is validated but not spawned.
7. Verified enemy orientation mathematically through front-detail axis measurement and normalized corridor scale: shambler about 1.386×1.151×1.520 m, crawler about 1.826×0.597×1.808 m.
8. Completed the user-requested final player-suit render-readiness probe: GLB loads, all five pivots and nine materials exist, accent recoloring works, first-person helmet hiding works, and measured bounds are about 0.954×1.968×0.731 m.
9. Updated the live architecture, Baku integration, code map/index/context cache and authoring README.

### Result

Closed successfully. Final verification:

- `pnpm build` — exit 0;
- `pnpm lint` — exit 0;
- `pnpm typecheck` — exit 0;
- `pnpm test` — exit 0, 7 test files / 50 tests passed;
- `pnpm run assets:check` — exit 0 over `assets/generated/runtime`, fileCount 3, totalBytes 3,954,112, `unsupportedFiles: []`;
- browser solo smoke — GLB creatures/props rendered;
- browser DeathMatch smoke — live server/client rendered GLB suits, props and creatures;
- measured browser spot checks after warm-up — solo about 75.1 FPS / 24.6 MB heap, DeathMatch about 104.3 FPS / 32.3 MB heap; these are variable preview measurements, not controlled benchmarks.

Non-blocking known warning: browser bundle about 698 kB minified / 179 kB gzip because Three.js/GLTFLoader are bundled. Runtime GLBs are separate assets totaling 3,954,112 bytes.

### Main session files

- `docs/WorkSession/ses4/ses4_overview.md`
- `docs/WorkSession/ses4/megaplan.md`
- `docs/WorkSession/ses4/ses4_changes_list.md`
- `docs/WorkSession/ses4/ses4_asset_contracts.md`
- `docs/WorkSession/ses4/ses4_problems_and_solutions.md`
- `docs/WorkSession/ses4/ses4_report.md`
- `docs/WorkSession/ses4/player-suit-preview.png`
- `docs/WorkSession/ses4/reactor-creatures-preview.png`
- `assets/previews/player-suit.png`
- `assets/previews/reactor-creatures.png`

### Next starting point

Collect user feedback on the detailed suit and creature pack. Decide the next art slice deliberately: exit hatch/airlock, wall/rib modules, powerup props or creature-animation/rigging work. Do not activate broodmass or implement slime/egg damage until the gameplay mechanics are explicitly designed. If heavier visual complexity continues, first build controlled frame-time/draw-call measurements.

## ses5 — realistic articulated player suit

**Date:** 2026-12-22
**Folder:** `docs/WorkSession/ses5/`
**Status:** closed

### Rationale

The user liked the previous suit as a cute mechanical toy but asked for maximum feasible AA-inspired realism, a better costume and more convincing movement. Session 5 therefore replaced the rigid five-pivot suit with a skinned articulated pressure suit while keeping gameplay, networking, balance and other creature/environment behavior frozen.

### What was done

1. Probed Baku armature/skin export and froze a 17-bone contract: hips/spine/chest/neck/head plus upper-arm/forearm/hand and upper-leg/lower-leg/foot chains per side, with a rigid runtime-controlled `HelmetAssembly`.
2. Rebuilt the Baku player-suit generator into a detailed light-fabric/off-white pressure suit with anatomically tapered limbs, layered armor, dark flexible seals, backpack/life-support detail, shaped gloves/boots, chest equipment, helmet/respirator/collar detail, corrected hoses and packed procedural albedo/normal textures.
3. Replaced rigid whole-limb animation with procedural skeletal posing: idle breathing/weight shift, torso counter-rotation, forward/lateral lean, hip/knee/foot articulation, counter-phase arm swing and persistent movement phase.
4. Rewrote the procedural fallback around the same rig/animation interface.
5. Updated GLB instantiation to use SkeletonUtils, per-player cloned materials, intentionally shared immutable geometry, helmet attachment/hiding and one validated unified skeleton per player instance.
6. Updated renderer motion sampling for smoothed movement amount, signed forward/lateral movement and reverse stride phase.
7. Fixed geometric, material and runtime integration problems documented in `ses5_problems_and_solutions.md`, including export QA collapse, skinned-clone ownership, redundant skin skeletons, normal-map export ordering, first-person camera/body overlap and regeneration-time file locking/HTML fallback noise.
8. Enabled single-sided suit materials and added a visual-only 0.18 m backward offset for the local player's suit so first-person forward visibility remains clear; remote suits remain at authoritative positions.

### Result

Closed successfully. Final player-suit export: **25,284 triangles, 27,123 vertices, 2,063,096 bytes**, zero degenerate/non-manifold geometry. Final verification:

- `pnpm build` — exit 0; browser bundle **703.04 kB minified / 180.29 kB gzip** with the existing non-blocking chunk-size warning;
- `pnpm lint` — exit 0;
- `pnpm typecheck` — exit 0;
- `pnpm test` — exit 0, **7 test files / 50 tests passed**;
- `pnpm run assets:check` — exit 0 over `assets/generated/runtime`, fileCount 3, totalBytes **4,299,284**, `unsupportedFiles: []`;
- Markdown scan — 38 files, no missing local Markdown links; active documentation rooted file-reference scan — 18 files, 117 unique references, no missing files;
- fresh DeathMatch browser smoke loaded the final `/player-suit.glb` at exactly **2,063,096 decoded bytes**;
- structural GLB validation confirmed **17 mesh nodes — 10 skinned body meshes and 7 rigid helmet meshes**, 10 equivalent 17-joint skins with byte-identical inverse-bind matrices, 10 embedded images / 12 GLB textures and no double-sided materials;
- GLB integration probe confirmed 17 bones, 10 skinned meshes, 7 rigid meshes, 1 unified skeleton per player instance, correct helmet visibility and safe shared-geometry/per-player-material ownership;
- final animation probe measured elbow rotation delta 0.2450 rad, knee rotation delta 0.2256 rad and hips positional delta 0.0373 m for the sampled locomotion pose;
- forced fallback probe passed;
- final in-game DeathMatch inspection confirmed that the local suit keeps the forward first-person view clear;
- fresh focused live DeathMatch spot check measured about **73.8 FPS / 30.7 MB JS heap** on the second 180-frame pass; this remains a variable non-controlled measurement.

### Main session files

- `docs/WorkSession/ses5/ses5_overview.md`
- `docs/WorkSession/ses5/megaplan.md`
- `docs/WorkSession/ses5/ses5_changes_list.md`
- `docs/WorkSession/ses5/ses5_rig_contract.md`
- `docs/WorkSession/ses5/ses5_problems_and_solutions.md`
- `docs/WorkSession/ses5/ses5_report.md`
- `docs/WorkSession/ses5/player-suit-preview.png`
- `assets/previews/player-suit.png`

### Next starting point

Get user feedback on the articulated suit in real multiplayer motion. Before the next heavier visual expansion, create a controlled camera-path frame-time/draw-call benchmark. Candidate art slices remain exit hatch/airlock, wall/rib modules, powerup props and creature animation/rigging. Do not activate broodmass or implement slime/egg damage without explicit gameplay design.

## ses6 — public multiplayer deployment

**Date:** 2026-12-22
**Folder:** `docs/WorkSession/ses6/`
**Status:** closed

### Rationale

The user asked to deploy the current game to their Ubuntu server so multiplayer could be tried over the internet and requested the public address. Session 6 was therefore an operations/deployment session with gameplay, balance, controls, assets and protocol rules frozen.

### What was done

1. Probed the server read-only through Paramiko SSH without exposing the password: Ubuntu 22.04 x86_64, systemd available, no existing Node/web server, enough resources, initially only SSH public.
2. Added optional production static-file serving to the authoritative Node server with traversal rejection, correct MIME types, precompressed gzip support and ETag/304 revalidation.
3. Changed the production browser default to same-origin `ws(s)://<page-host>/ws` while preserving localhost development behavior.
4. Enabled WebSocket permessage-deflate as a network-cost mitigation.
5. Added `scripts/package-deployment.mjs` and `pnpm run package:deploy`; the final archive was 2,761,467 bytes with SHA-256 `b1a59c596dddf65fb36e09006ae0eff5d1077da641134340444657cd71979945`.
6. Installed verified Node.js `v24.24.0` under `/opt`, uploaded the archive with resumable retry logic, verified the remote hash and deployed under `/opt/bmbdm`.
7. Created unprivileged user `bmbdm` and enabled `bmbdm-deathmatch.service`; the service serves static files plus `/health` and `/ws` on port 80 with systemd restart/hardening and `CAP_NET_BIND_SERVICE`.
8. Redeployed improved artifacts through staging swaps with timestamped rollback copies under `/opt/bmbdm-backup-*`.
9. Verified exact packaged payload locally, then public `/health`, gzip index/GLB delivery, traversal rejection, WebSocket welcome/snapshot/compression and browser DeathMatch rendering.
10. Measured and documented the key infrastructure caveat: the path from the workspace is about 200 ms with 20–25% ICMP packet loss in bursts. Browser WebSocket drops occur even though the server process stays healthy.

### Result

Closed successfully. Public test address:

```text
http://38.180.106.158/
```

Final verification:

- `pnpm build` — exit 0; browser bundle 703.15 kB minified / 180.32 kB gzip with the existing non-blocking chunk-size warning;
- `pnpm lint` — exit 0;
- `pnpm typecheck` — exit 0;
- `pnpm test` — exit 0, 8 test files / 53 tests passed;
- `pnpm run assets:check` — exit 0, fileCount 3, totalBytes 4,299,284, `unsupportedFiles: []`;
- exact packaged payload smoke — static gzip, traversal rejection, WebSocket welcome/pong and permessage-deflate negotiation passed;
- public endpoint probes — `/health`, gzip `/`, gzip `/player-suit.glb` and traversal 404 passed;
- public WebSocket probe — compression negotiated, 22-second connection survived with 217 snapshots/10 pongs, but one 16.4-second loss gap occurred before buffered recovery;
- public browser smoke — arena/HUD/roster/live timer rendered with ping about 203 ms; the preview later showed `CONNECTION LOST` while the service remained active.

The deployment is usable for testing, but not yet a quality realtime host. There is no domain, TLS/`wss`, CDN, reverse proxy or reconnect recovery. A better-region/higher-quality host is the first correct fix for internet multiplayer stability.

### Main session files

- `docs/WorkSession/ses6/ses6_overview.md`
- `docs/WorkSession/ses6/megaplan.md`
- `docs/WorkSession/ses6/ses6_changes_list.md`
- `docs/WorkSession/ses6/ses6_problems_and_solutions.md`
- `docs/WorkSession/ses6/ses6_report.md`

### Next starting point

Get user feedback from real multiplayer attempts at `http://38.180.106.158/`, separating gameplay observations from network drops. Decide whether to move to a better host/region before judging internet feel. If internet play continues, prioritize reconnect handling, input-cadence/traffic measurement and possibly stored-input rollback/replay. Consider domain/TLS only after the hosting-quality decision.

## ses7 — redeploy after server reset

**Date:** 2026-12-26
**Folder:** `docs/WorkSession/ses7/`
**Status:** closed

### Rationale

The user wiped the remote server completely and asked to restore the game. Session 7 was therefore an operations/redeployment session: verify the fresh system, reinstall the runtime, redeploy the existing verified artifact, configure systemd and prove public access again without changing gameplay or application behavior.

### What was done

1. Probed the reset server read-only through Paramiko SSH without exposing the password: Ubuntu 22.04.5 LTS x86_64, systemd 249, enough disk/RAM, no pre-existing Node/web server and no collisions at the target paths.
2. Recorded the fresh SSH host key by fingerprint only: `ssh-ed25519 sha256:DnBM0BxsRCkMUviK2EPobqdENSwtZ05Dbv7VrCtw71w`.
3. Verified that the existing Session 6 deployment archive was present, hash-correct and not stale, so the exact artifact was reused: 2,761,467 bytes, SHA-256 `b1a59c596dddf65fb36e09006ae0eff5d1077da641134340444657cd71979945`.
4. Installed verified Node.js `v24.24.0` under `/opt` after SHA-256 verification.
5. Uploaded the deployment archive by SFTP, verified the remote hash and unpacked it under `/opt/bmbdm`.
6. Created unprivileged user `bmbdm` and enabled `bmbdm-deathmatch.service`; the service serves static files plus `/health` and `/ws` on port 80 with systemd restart/hardening and `CAP_NET_BIND_SERVICE`.
7. Verified remote loopback `/health`, gzip static delivery, GLB delivery and traversal rejection.
8. Verified the same HTTP/gzip/traversal behavior publicly from the workspace.
9. Ran a public WebSocket probe: permessage-deflate negotiated, 176 snapshots and 8 pongs arrived over about 18 seconds, gaps were 76–123 ms with average 99 ms and no server-side close occurred.
10. Browser-smoked public DeathMatch. The arena/HUD/roster/timer rendered, the connection remained active for more than two minutes, ping was about 204–210 ms, and a second live roster entry (`Runner 92`) appeared during observation.
11. Updated live architecture/cache/plan docs to remove stale facts from the wiped-server deployment and to separate the improved short network measurement from the older Session 6 loss evidence.

### Result

Closed successfully. Public test address:

```text
http://38.180.106.158/
```

Final verification:

- `pnpm build` — exit 0; browser bundle 703.15 kB minified / 180.32 kB gzip with the existing non-blocking chunk-size warning;
- `pnpm lint` — exit 0;
- `pnpm typecheck` — exit 0;
- `pnpm test` — exit 0, 8 test files / 53 tests passed;
- `pnpm run assets:check` — exit 0, fileCount 3, totalBytes 4,299,284, `unsupportedFiles: []`;
- remote archive SHA-256 — matched the local artifact exactly;
- systemd final inspection — `bmbdm-deathmatch.service` enabled/active/running, Node `v24.24.0`, port 80 listening, loopback health uptime 1,114 seconds;
- public endpoint probes — `/health`, gzip `/`, gzip `/player-suit.glb` and traversal 404 passed;
- public WebSocket probe — compression negotiated, stable 18-second snapshot/pong flow without server-side close;
- public browser smoke — connected and remained active for more than two minutes without `CONNECTION LOST`;
- documentation scan — 47 Markdown files, no missing local Markdown links; active rooted file-reference scan — 12 files, 147 unique references, no missing files after excluding the known prose phrase `docs/session records`.

The deployment is usable for testing. The short network measurement after reset was much better than Session 6 — 20/20 ICMP replies at about 200–203 ms and stable snapshot spacing — but latency remains high and longer play-session evidence is still needed. There is no domain, TLS/`wss`, CDN, reverse proxy or reconnect recovery.

### Main session files

- `docs/WorkSession/ses7/ses7_overview.md`
- `docs/WorkSession/ses7/megaplan.md`
- `docs/WorkSession/ses7/ses7_changes_list.md`
- `docs/WorkSession/ses7/ses7_report.md`

### Next starting point

Get user feedback from real multiplayer attempts at `http://38.180.106.158/`. Monitor whether the improved network path remains stable across repeated sessions before deciding whether a better host/region is still necessary. If internet play continues, prioritize reconnect handling, input-cadence/traffic measurement and possibly stored-input rollback/replay. Consider domain/TLS only after the hosting-quality decision.

## ses8 — realism pass, randomization, input methods, sprint, scripted deployment

**Date:** 2026-12-26 → 2026-12-30
**Folder:** `docs/WorkSession/ses8/`
**Status:** closed

### Rationale

Opened as a pure asset/rendering realism pass over the player suit and creatures. Expanded twice by explicit user direction: first with powerup pictograms, randomized map population and input-method selection, then with sprint mode (forcing wire protocol v2) and a repeatable scripted deployment.

### What was done

1. Rebuilt suit/creature materials on scanned CC0 1024px PBR sets; creature bodies became continuous voxel-remeshed organic surfaces with tube-curve tentacles; creature GLB halved as a shading-fix side effect.
2. Iterated suit anatomy through four user-review rounds: organic limbs/gloves/boots, V-taper torso, continuous pelvis with glute lobes replacing the ball, cuff-overlapped gloves with separated fingers, and finally correct palm-to-thigh hand orientation.
3. Added billboarded powerup pictograms (bomb/flame/lightning) above pickup crystals.
4. Built seeded map-population randomization, then root-caused the "same level every time" complaint to the static soft-block layout and re-scattered the layout itself; the exit now hides under a random soft block; candidates validate against the full map validator with retry.
5. Added the InputSource abstraction with keyboard/mouse, gamepad (user-confirmed on hardware) and touch (mobile default); menu controls selector with per-kind hints.
6. Implemented sprint mode end-to-end: 1.45x multiplier in both simulations, wire protocol v2, server pass-through, predictor parity, Shift / LB-L3 / stick-edge bindings.
7. Automated deployment: `scripts/deploy-upload.py` with pinned host key, SHA-256 verification, retries, timestamped backups; `pnpm deploy` packages and uploads in one command; redeployed publicly with protocol v2 verified live.

### Result

Closed successfully. Public test address `http://38.180.106.158/` serves the current build. Final verification:

- `pnpm build` / `lint` / `typecheck` — exit 0;
- `pnpm test` — exit 0, **68 tests passed**;
- `pnpm run assets:check` — exit 0, fileCount 3, totalBytes 16,609,916, `unsupportedFiles: []`;
- remote SHA-256 matched; `/health` reports `protocolVersion: 2`; WS sprint input accepted with confirmed movement; all assets 200 with gzip.

### Next starting point

Collect the user's verdict on the final hand orientation and mobile/touch behavior on real hardware. If the suit still reads unanatomical, the remaining lever is bone/proportion-level rig changes. Deathmatch layout randomization is deliberately deferred pending the symmetry-fairness decision. Watch FPS on real hardware — the suit is now 89k triangles.

## ses9 — monster attacks, symmetric DeathMatch layouts, protocol v3

**Date:** 2026-12-30
**Folder:** `docs/WorkSession/ses9/`
**Status:** closed

### Rationale

User-directed gameplay expansion: give monsters attack mechanics (poisonous slime trails, broodmass slime bombs), resolve the deferred DeathMatch layout-randomization fairness question, and ship the result publicly.

### What was done

1. Crawler enemies leave a poisonous glowing green trail on their last two occupied tiles; player overlap kills. Implemented in both simulations, rendered in the client, carried in protocol v3 snapshots.
2. Broodmass (previously unused GLB asset) became a gameplay entity: slow movement, drops an ownerless slime bomb every 5 tiles of movement, slime explosions reuse normal blast mechanics with fluorescent green rendering, durability is 3 hits counted per contributing bomb explosion — simultaneous distinct bombs count as distinct hits.
3. DeathMatch soft-layout randomization implemented with four-fold mirror symmetry: the soft-block multiset redistributes over mirrored orbits so all spawn quadrants stay fair; validator-gated with retry.
4. Wire protocol bumped to v3 (bomb/explosion kind, enemy hitsTaken/trailTiles); server mapping and client validation updated.
5. Fixed in-flight: HUD bomb counter counted slime bombs against player capacity; headless smoke blindness solved with `?input=`/`?warp=` query capabilities.
6. Server log/performance check over SSH: service healthy, negligible CPU/memory, no errors; noted that client FPS cannot be derived from server logs.
7. Deployed publicly; health reports `protocolVersion: 3` and live snapshots carry the new fields.

### Result

Closed successfully. Final verification:

- `pnpm build` / `lint` / `typecheck` — exit 0;
- `pnpm test` — exit 0, **147 tests passed** (up from 68; rounds 1–5 added regression, chat and multi-room coverage);
- Node soak test — 3000 ticks of live simulation, all new mechanics firing, zero exceptions;
- warp smoke — poison trails visibly rendered, kill mechanics confirmed in-browser;
- public probe — `protocolVersion: 3`, v3 enemy fields in live snapshots; round 4: DeathMatch roster 4+4+1 (9 hostiles), lobby/arena chat on `/chat`. Round 5 (final): multi-room architecture — wire protocol v4 (room codes, queued message), RoomManager with hybrid matchmaking (auto-fill + shareable coded rooms isolated from auto-fill), MAX_ROOMS capacity (default 12 = 48 players) with a FIFO waiting queue and live position updates instead of rejection, per-room arena chat (chat protocol v2), server heartbeat against zombie sockets, client menu room-code input + queue overlay + HUD room code. Verified: 13 RoomManager unit tests, ws-level e2e (6 clients vs MAX_ROOMS=1: queueing, admission order, v3 rejection, input-while-queued regression) 10/10, CDP browser smoke (queue overlay -> admission -> HUD room code). Round 6 (final): capacity capped at MAX_ROOMS=6 (24 players) per user decision; server operational logging to journald (room/join/leave/queue lifecycle — queue lines are the expansion signal); server hardening — SSH key-only auth (password auth verified dead), ufw default-deny with only 22+80 open, canonical systemd unit in repo synced every deploy, deploy pipeline switched to ed25519 key auth; service confirmed running as dedicated nologin user bmbdm.

### Main session files

- `docs/WorkSession/ses9/ses9_overview.md`
- `docs/WorkSession/ses9/ses9_changes_list.md`
- `docs/WorkSession/ses9/ses9_report.md`

### Next starting point

Collect the user's manual playtest verdict on slime trails, broodmass slime bombs and symmetric arena layouts. Trail visual loudness and slime density are material/ruleset-only tweaks if tuning is needed. Hand anatomy refinement, touch-on-hardware and client FPS measurement remain user-deferred.
## ses10 — megaplan M0–M3: instrumentation, CI, protocol v5 reconnect, bomb kicking, body blocking

**Date:** 2027-01-01
**Folder:** `docs/WorkSession/ses10/`
**Status:** closed

### Rationale

User-approved megaplan to close the proof-base gap: no FPS measurement, no round
statistics, no CI, no reconnect, no round-ready flow — plus two gameplay gaps
(bomb kicking, body blocking) decided by fiat.

### What was done

1. M0: development-plan actualized to v1.0 (multi-room/queue/chat/hardening recorded); deathmatch baseline amended.
2. M1: client perf telemetry (F3 overlay behind `?debug=1`, perf-report to journald), round-stats accumulator, GitHub Actions CI — first run caught a real typecheck fixture bug; 3/3 runs green since.
3. M2: protocol v5 — reconnect tokens with 60s grace (slot + round progress preserved), round-ready flow; client auto-reconnect with backoff and localStorage-persisted token keyed to room.
4. M3: bomb-kick powerup end-to-end (contact kick, sliding phase, rendering, HUD, audio, map placements) and body blocking behind a ruleset rollback flag.
5. Deployed to production; verified by real browser tab-kill smoke — server journal shows `join → disconnect (held) → rejoin` on the same slot within 15s, token rotated.

### Result

Closed successfully. Production on protocol v5. Final verification: build/lint/typecheck exit 0; **160 tests passed**; protocol e2e PASS; CI 3/3 green; production health `protocolVersion: 5`; tab-kill reconnect confirmed in server journal. Backup `/opt/bmbdm-prev-20270101-181910`.

### Main session files

- `docs/WorkSession/ses10/megaplan.md` (the approved plan)
- `docs/WorkSession/ses10/ses10_overview.md`
- `docs/WorkSession/ses10/ses10_changes_list.md`
- `docs/WorkSession/ses10/ses10_problems_and_solutions.md`
- `docs/WorkSession/ses10/ses10_report.md`

### Next starting point

Megaplan phases M4–M7 remain: content assets (exit hatch, wall/rib, powerup props), creature animation (gated on FPS baseline — collect real perf-report data first), rate-limit + bundle size, and the 3–4 player playtest package with balance iteration. The playtest is the critical proof gate: round-ready flow, body blocking under latency, and death readability have only unit-level evidence. Two process lessons recorded in the context cache: Python text-mode writes CRLF-pollute this LF repo; `pnpm deploy` does not build — always build first.

## ses11 — megaplan M4+M6: content assets, rate limiting, bundle code-splitting

### Scope

Megaplan M4 (content assets: powerup props, exit hatch, wall rib modules, floor detail), M6.1 (connection-level rate limiting + hello-timeout), M6.2 (bundle code-splitting), deploy + live verification, M7.1 playtest checklist.

### Result

Closed successfully. Three commits (0b623cc, 740436a, 5e22174), CI green, production deployed and live-verified: rate limiter refused exactly the 13th+ connections in a live probe with matching journald lines; initial bundle 743kB -> 25kB with prefetch-verified lazy mode entry. Backup /opt/bmbdm-prev-20270102-010427.

### Main session files

- `docs/WorkSession/ses11/ses11_overview.md`
- `docs/WorkSession/ses11/ses11_changes_list.md`
- `docs/WorkSession/ses11/ses11_problems_and_solutions.md`
- `docs/WorkSession/ses11/ses11_report.md`
- `docs/playtest-checklist-m7.md`

### Next starting point

M7 playtest (checklist ready, user organizes 2-4 players) — it double-duties as FPS baseline source via automatic perf-reports; M5 creature animation stays gated until that data exists. FPS automation is impossible on this machine (rAF throttled in all harnesses, control-measured); load facts known: ~300-400 draw calls, ~500-560k tris solo.

## ses12 — megaplan M5: skeletal creature animation, soft-block instancing, pipeline limits experiment

### Scope

Megaplan M5 (creature skeletal animation, user-chosen path A — full Baku-authored rigging + clips as a pipeline-limits experiment), perf-audit top item (soft-block instancing), documentation maintenance round, deploy + production verification.

### Result

Closed successfully. Three commits (2601e49, 4e03e4d, 87434ed) pushed, production deployed and verified byte-exact (bundle hash + creature GLB match, health v5). Backup /opt/bmbdm-prev-20270102-142000. Nine programmatic animation clips (idle/move/death x 3 creatures) authored in the Baku pipeline and playing through a runtime AnimationMixer state machine with corpse persistence; CPU cost ~4.5% of frame budget worst-case, inside the 10% acceptance envelope. Soft blocks instanced: 52 draw calls vs ~360 legacy in the 48-block harness scene. Six pipeline limits discovered and documented (native exporter never emits animation, quaternion-mode silent no-op, bone-local axes, StructRNA invalidation, NLA-stash multi-clip path, pnpm-wrapper SSH failure).

### Main session files

- `docs/WorkSession/ses12/ses12_overview.md`
- `docs/WorkSession/ses12/ses12_changes_list.md`
- `docs/WorkSession/ses12/ses12_problems_and_solutions.md`
- `docs/WorkSession/ses12/ses12_report.md`

### Next starting point

M7 playtest (user organizes 2-4 players, checklist ready since ses11) — verdicts on body blocking, bomb readability, death clarity, kick balance plus automatic perf telemetry. M5 closing measurement: user F3 on the same scene for the <=10% confirmation. Deferred: creature triangle density re-authoring (own phase), shadow-map resolution tradeoff (user call), advanced enemy behaviors (design space, needs user direction). Classic-rules backlog corrected — exit penalty and powerup destruction implemented since the initial commit.
