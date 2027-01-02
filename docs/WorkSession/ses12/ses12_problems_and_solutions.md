# ses12 — problems and solutions

## P1. `ba.export.glb` never exports animations (pipeline limit 1)

The baku native GLB exporter is a current-frame static exporter: skins survive,
animation data never does, regardless of correct action slot-binding (proven by
a minimal probe — clip present in Blender, absent in the GLB). Solution: export
through `bpy.ops.export_scene.gltf` with `export_animations: true,
export_force_sampling: true` inside the same Psychoscript; the native exporter
stays as a QA-metrics sidecar (`-qa.glb` in tmp). Multi-clip export uses the
NLA-stash pattern: author action → keyframe → push to a muted NLA track → clear
the active action — the exporter emits each track as a named clip.

## P2. Euler keyframes silently no-op on pose bones (pipeline limit 2)

Blender pose bones default to `rotation_mode = "QUATERNION"` — assigning
`rotation_euler` is silently ignored and the exported tracks are constant. The
first probe clip exported 15 channels of nothing. Solution: set
`poseBone.rotation_mode = "XYZ"` before euler keyframing, and self-validate
inside Blender by sampling the pose at two frames before export — a constant
pose means authoring failed, no downstream debugging needed.

## P3. Pose bone transforms are bone-local, Y along the bone (pipeline limit 3)

The first death clips keyed squash on world-axis intuition — Z is up, so scale-Z
flattens. Wrong: pose bone transforms are bone-local and Y runs along the bone
axis, which for BodyBone is vertical. The result was sideways pancaking —
invisible, unreadable corpses that cost a full build cycle of ghost debugging
(the corpse persistence system was blameless, verified live). Solution:
vertical squash/bob/sink are scale-Y/location-Y in pose space; the fixed death
clip reads as a dramatic squash-splat with tentacles splaying outward.

## P4. StructRNA invalidation, twice (pipeline limit 4)

EditBone references die when leaving edit mode ("StructRNA of type EditBone has
been removed") — bones must be captured as name strings and re-fetched. Then
the same trap again one level up: tube mesh objects referenced for clip
authoring died inside `joinMeshesByMaterial` — bone-name arrays must be
captured before consolidation, never object references across joins.

## P5. swiftshader wall-clock distortion makes real-time capture unusable

Software rendering runs ~2s/frame in the harness, so wall-driven clip timing
cannot be caught mid-animation by frame-targeted screenshots — a 1.5s death
clip is over before the next frame renders. Solution split by question: clip
CONTENT verified with a freeze-time pose viewer (`creature-pose-test.html`,
`mixer.setTime` at exact normalized times); runtime STATE MACHINE verified with
live CDP object probes instead of pixels.

## P6. Corpse persistence was never broken — the corpse was just unreadable

Hours of debugging the death flow (timestamps, expiry windows, group removal)
preceded P3's discovery. Live probes proved corpse persistence worked exactly
as designed — present at probes 0/1, removed precisely at expiry. The visible
symptom (no corpse in any capture) came entirely from the bone-local axis bug.
Lesson: verify the visual content of an animation before debugging the system
that plays it.

## P7. paramiko SSH banner timeouts under the pnpm wrapper

`pnpm run deploy:upload` failed repeatedly with "Error reading SSH protocol
banner" while isolated paramiko connections — including a byte-exact replica of
the script's connect+auth sequence — succeeded 9/9 in the same minutes.
Discriminating experiment: `py scripts/deploy-upload.py` direct — immediate
success, upload in 38.6s. The mechanism (stdio/console inheritance affecting
socket timing on Windows) is undiagnosed, but the operational rule is certain:
run the deploy upload directly with `py`, never through the pnpm wrapper.

## P8. Heredoc backtick escaping (recurrence)

JavaScript template literals inside `cat <<EOF` heredocs bit twice more despite
the ses10 lesson — backticks are command substitution even inside quoted
heredoc delimiters in some shells here. Reinforced rule: patch scripts are
written as files with the write tool, never heredoc'd; files to be patched are
normalized to LF first because the write tool emits CRLF on Windows.

## P9. Move animation frozen by crossfade flip-flop (found by user on prod)

User report: FPS fine, idle animation plays, but moving monsters glide in a
completely frozen pose. Root cause chain: the sim ticks at 30 Hz while render
frames run at 144 Hz, so per-frame finite-difference speed is zero on most
render frames — the moving flag flip-flopped several times per second, and
every flip restarted a crossfade whose `reset()` pinned both clips at time
zero. Two amplifier failures: the speed on tick frames was also garbage
(0.038 tiles in one render frame = 5.5x overestimate), and the verification
harness moved enemies continuously per-frame, so it could never reproduce the
stepping reality of the actual game. Solution: the sim exposes the exact
signal — enemies move at constant type speed and `direction` zeroes when
stopped — so the entire measurement scaffold was deleted in favor of
direction-driven state plus per-type constant playback rates (the speeds are
constants, making measured rates a roundabout way to compute 1.0). Harness
now steps positions at 30 Hz. Verification: move actions hold weight 1.0 with
advancing time under stepped movement, gait poses visibly differ across
frames. Lesson: animation state machines driven by derived numeric signals
need noise analysis at the actual data rate, and harness fidelity means
matching the production data cadence, not just the data shape.

## P10. Split-deploy stale archive (caught by hash check)

The P7 workaround created its own trap: running `py scripts/deploy-upload.py`
alone uploads the existing archive in tmp/deploy — built before the fix — so
the first "successful" fix deploy actually re-deployed the pre-fix bundle.
Caught by the post-deploy bundle-hash comparison against local dist. Correct
sequence: `node scripts/package-deployment.mjs && py scripts/deploy-upload.py`.
