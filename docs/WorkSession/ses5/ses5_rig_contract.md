# Session 5 rig contract — articulated player suit

**Date:** 2026-12-22
**Status:** implemented Session 5 contract

## Architecture decision

The Session 5 suit uses a real exported glTF skin/armature instead of rotating five rigid whole-limb pivot empties.

Evidence from the Baku probe:

- Blender armature data, bones, vertex groups and armature modifiers can be authored through Baku/Psychoscript.
- `ba.export.glb` exports a `skins` section and bone nodes.
- Bone-parented attachments also export in the node hierarchy, but the runtime instead reparents the separate `HelmetAssembly` to the head bone with `Object3D.attach()` so first-person hiding remains explicit and controllable.
- Three.js provides `three/examples/jsm/utils/SkeletonUtils.js` for correct skinned-mesh cloning.

## Required exported nodes

The runtime contract requires these bone/node names exactly:

- `HipsBone`
- `SpineBone`
- `ChestBone`
- `NeckBone`
- `HeadBone`
- `LeftUpperArmBone`
- `LeftForearmBone`
- `LeftHandBone`
- `RightUpperArmBone`
- `RightForearmBone`
- `RightHandBone`
- `LeftUpperLegBone`
- `LeftLowerLegBone`
- `LeftFootBone`
- `RightUpperLegBone`
- `RightLowerLegBone`
- `RightFootBone`
- `HelmetAssembly`

`HelmetAssembly` is not skinned. The runtime attaches it to `HeadBone` and hides it for the local first-person player.

## Required materials

- `SuitWhite`
- `SuitArmorShadow`
- `SuitJoint`
- `SuitFabric`
- `SuitBoot`
- `SuitVisor`
- `SuitAccent`
- `SuitWarning`
- `SuitRed`
- `SuitMetal`

`SuitAccent` and `SuitVisor` remain runtime-recolor/pulse materials. `SuitAccent` remains untextured so per-slot recoloring is not constrained by baked albedo data. Suit materials are authored single-sided/backface-culled; closed suit geometry must remain visually correct without double-sided rendering.

## Runtime animation contract

The renderer passes a phase-persistent animation state instead of deriving stride directly from wall-clock time:

- smoothed `movementAmount`;
- persistent `phase` advanced only while moving;
- signed `forwardAmount` for forward/backward lean;
- signed `lateralAmount` for strafe lean;
- spawn-protection state.

The animator procedurally drives hips/spine/chest/head, shoulders/elbows/hands and hips/knees/feet. No baked animation clip is required for Session 5.

## First-person visual placement

Logical player position and collision state do not change. The renderer offsets only the local player's visual suit 0.18 m backward from the camera-center position so compact shoulder/body geometry does not obstruct the forward view. Remote-player suits remain at their authoritative visual positions.

## Compatibility rule

The GLB path and procedural fallback expose the same `PlayerSuitModel` shape: group, helmet, rig nodes, accent material and visor material. The fallback may be simpler visually, but must not expose a different animation interface.
