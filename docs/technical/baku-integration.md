# Baku integration boundary

**Status:** implemented offline-authoring boundary v1.5 · 2026-12-22
**Scope:** safe use of `anomalyco/baku` as an offline asset-authoring utility for the restarted project

## Role boundary

Baku is an agent-controllable headless Blender daemon/CLI system. It is useful for procedural asset authoring, scene manipulation, preview rendering and export automation. It is **not** a text-to-3D model generator and does not replace art direction, mesh design, materials or gameplay readability work.

Baku must remain an offline authoring tool. The game must not depend on Baku, Blender, a daemon, MCP or a local service at runtime.

## Installation constraints in this workspace

- Portable installation only at `F:/Baku`; invoke `F:/Baku/bin/ba.exe` explicitly.
- Do not run the upstream installer as part of project verification.
- Do not mutate global PATH, registry or shell profile for Baku.
- Keep farm, worker, relay, mDNS, persistent services, remote publishing and unreviewed extensions disabled.
- Use project scripts with `--no-default-extensions` unless a specific reviewed bundled extension is required.
- Treat generated content as untrusted until geometry/budget validation passes.
- Baku scripts may write only inside the project asset tree or a deliberately chosen temporary workspace.

## Installed state

- `ba --version` reports `ba 0.7.5 (9664773 2026-12-18)`.
- Blender `5.3.0` was confirmed through a no-default-extensions smoke session on 2026-12-21.
- The installer was not run; no PATH or registry mutation was intentionally performed.

## Runtime asset boundary

Only `assets/generated/runtime/` is served by Vite as runtime-generated content. Authoring scripts export GLBs first into `tmp/baku-authoring/` and copy them into `assets/generated/runtime/` only after geometry QA passes. This keeps Baku temporary export directories, orphan files and partially written artifacts out of the browser public root.

`pnpm run assets:check` intentionally scans `assets/generated/runtime/`, not the broader authoring/generated tree.

## Repeatable player-suit pipeline

Owning build script: `tools/baku-authoring/build-player-suit.mjs`.

Run:

```sh
pnpm run assets:player-suit
```

Outputs:

| Output | Owning source/script |
|---|---|
| `assets/source/player-suit.blend` | `tools/baku-authoring/scripts/player-suit.js` |
| `assets/generated/runtime/player-suit.glb` | same source, exported through Baku |
| `assets/previews/player-suit.png` | `tools/baku-authoring/scripts/player-suit-preview-lighting.js` plus `render.frame` |

The build script resets a unique temporary Baku session, deletes only its owned outputs before regeneration, runs geometry QA, renders an EEVEE preview and shuts the session down. It fails if degenerate triangles or non-manifold edges are reported.

Current suit contract consumed by the browser:

- 17 bones: `HipsBone`, `SpineBone`, `ChestBone`, `NeckBone`, `HeadBone`, plus per-side `UpperArmBone`, `ForearmBone`, `HandBone`, `UpperLegBone`, `LowerLegBone` and `FootBone` with `Left`/`Right` prefixes;
- rigid `HelmetAssembly`, attached to `HeadBone` at runtime and hidden for the local first-person player;
- materials include `SuitWhite`, `SuitArmorShadow`, `SuitJoint`, `SuitFabric`, `SuitBoot`, `SuitMetal`, `SuitVisor` and `SuitAccent`;
- `SuitAccent` remains untextured and is recolored per player slot at runtime;
- suit materials are single-sided/backface-culled;
- locomotion is not baked into the GLB; runtime procedural posing drives the exported skeleton.

Current export: **25,284 triangles, 27,123 vertices, 2,063,096 bytes**, zero degenerate triangles/non-manifold edges. The detailed suit uses packed procedural albedo and normal textures for armor grime/fabric weave/rubber/metal variation while preserving the unpainted `SuitAccent` recoloring channel. Structural inspection: 17 mesh nodes (10 skinned body meshes, 7 rigid helmet meshes), 10 equivalent 17-joint skins, 10 embedded images and 12 GLB textures.

## Repeatable reactor-props pipeline

Owning build script: `tools/baku-authoring/build-reactor-props.mjs`.

Run:

```sh
pnpm run assets:reactor-props
```

Outputs:

| Output | Owning source/script |
|---|---|
| `assets/source/reactor-props.blend` | `tools/baku-authoring/scripts/reactor-props.js` |
| `assets/generated/runtime/reactor-props.glb` | same source, exported through Baku |
| `assets/previews/reactor-props.png` | `tools/baku-authoring/scripts/reactor-props-preview-lighting.js` plus `render.frame` |

The generated GLB contract contains five root object groups:

- `CargoCrateA` / `CargoCrateB` for destructible industrial cargo blockers;
- `OrganicBlockA` / `OrganicBlockB` for destructible organic blockers;
- `PlasmaCharge` for the placed bomb prop.

Material names consumed or validated at runtime include `CargoPaint`, `CargoFrame`, `CargoHazard`, `OrganicFlesh`, `OrganicGlow`, `ChargeBody` and `ChargeGlow`.

The authoring script bevels hard-surface pieces, applies modifiers before export and joins each prop root by material group. Material-specific meshes preserve material separation while keeping the runtime node/mesh count small. Current export: 11,084 triangles, 17,008 vertices, 901,304 bytes, zero degenerate triangles/non-manifold edges. GLB inspection: 22 nodes and 17 meshes.


## Repeatable reactor-creatures pipeline

Owning build script: `tools/baku-authoring/build-reactor-creatures.mjs`.

Run:

```sh
pnpm run assets:reactor-creatures
```

Outputs:

| Output | Owning source/script |
|---|---|
| `assets/source/reactor-creatures.blend` | `tools/baku-authoring/scripts/reactor-creatures.js` |
| `assets/generated/runtime/reactor-creatures.glb` | same source, exported through Baku |
| `assets/previews/reactor-creatures.png` | `tools/baku-authoring/scripts/reactor-creatures-preview-lighting.js` plus `render.frame` |

The generated GLB contract contains three root object groups:

- `CreatureSimple`, the visual replacement for the current `shambler` gameplay type;
- `CreatureSlime`, the visual replacement for the current `crawler` gameplay type;
- `CreatureBroodmass`, the largest organism, in active gameplay since Session 9 (slime bombs, three-hit durability).

Material names consumed or validated at runtime include `CreatureFlesh`, `CreatureWetMembrane`, `CreatureEyeWhite`, `CreaturePupil`, `CreatureSlime`, `CreatureSlimeCore`, `CreatureEggSac`, `CreatureSucker` and `CreatureVein`.

The authoring script uses deterministic procedural textures packed into the GLB, deformed organic primitives, curved segmented tentacles, material-group mesh consolidation and geometry QA. Current export: 28,048 triangles, 23,054 vertices, 1,334,884 bytes, zero degenerate triangles/non-manifold edges.

Runtime normalization scales the shared templates for corridor readability: `CreatureSimple` instances at 0.82 and `CreatureSlime` instances at 0.68. `CreatureBroodmass` remains unscaled contract geometry because it is not yet a live gameplay type.

## Operational lessons

- Reusing a non-reset Baku session can duplicate objects; owning builders reset a unique session every run.
- `script.run` must receive a project `root` or file writes can fail.
- Node.js provides `spawnSync`, not `spawnFileSync`, for builder process invocation.
- Preview lights are added after GLB export and are not saved into exported runtime assets.
- Blender object joins can leave orphan mesh datablocks in `.blend` data; runtime export quality should therefore be judged by the GLB mesh/node contract, not only object counts in Blender.
- Baku temporary export artifacts must not be written directly into the browser public root. A corrupted `.ba-export-*` directory once broke production asset copying; runtime GLBs are now staged under `tmp/baku-authoring/` first.
- Never use Blender Python primitives outside the documented Baku/Psychoscript capabilities without a smoke probe; inspect `api.help()` output when adding a new operation type.
- Generated Blender images can be packed and exported as GLB textures when connected as simple image textures; arbitrary Blender procedural-node graphs and bump-node setups are not a portable glTF contract. For normal maps, generate explicit tangent-style images, wire `ShaderNodeNormalMap`, and set the image colorspace to `Non-Color` before pixel upload/packing.
- Baku/Blender armatures, vertex groups and skins export reliably enough for the player suit. Keyframed Blender actions are not a reliable export path through the current Baku surface; runtime procedural skeletal animation is the approved player-suit pattern.
- Material-group consolidation can create multiple glTF skins sharing equivalent joints/inverse-bind matrices. Runtime loaders may unify those skeletons only after validating bone order and inverse-bind matrices.
- On Windows, the Vite watcher can keep files in the external runtime public directory occupied. The project excludes `assets/generated/runtime` from `server.watch` while leaving public serving enabled; do not remove that exclusion when iterating on generated GLBs.

## Authoring workflow

1. Author Baku/Psychoscript inputs under `tools/baku-authoring/`.
2. Save source `.blend` scenes under `assets/source/` when useful.
3. Export GLB/textures into `tmp/baku-authoring/` first through repeatable scripts.
4. Copy validated runtime files into `assets/generated/runtime/`; never hand-edit generated runtime outputs.
5. Render inspection images into `assets/previews/` rather than treating previews as runtime assets.
6. Validate runtime assets through `tools/asset-pipeline` before or after browser integration.

## Next asset set candidates

After the player suit, reactor props and creature pack, prioritize:

1. maintenance exit hatch/airlock;
2. wall/structural rib modules;
3. reactor channel/molten strip modules;
4. floor plate variants if procedural textures stop being sufficient;
5. additional creature variants or animation-ready rigs only after gameplay damage mechanics are decided.

## Quality rule

Baku output is raw material, not final game art. Every generated asset still needs readability, budget validation, material consistency and in-game verification.
