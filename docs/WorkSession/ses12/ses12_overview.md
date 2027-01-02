# ses12 — overview

**Date:** 2027-01-02
**Scope:** megaplan phase M5 (creature skeletal animation, path A), perf-audit top item (soft-block instancing), deploy + production verification, documentation maintenance round
**Status:** in progress

## Rationale

Ses11 closed M4/M6 and left M5 gated on an FPS baseline. The user measured the
baseline manually on prod (avg 144 fps vsync-capped, 1% low ~100, frame time
7–11ms against the 16.6ms/60fps budget) — the gate passed and M5 unblocked.
The user explicitly chose **path A** (full Baku-authored rigging + animation
clips with `THREE.AnimationMixer`) as an experiment to explore pipeline
capabilities and limits, over the cheaper procedural alternatives.

## Categories

- **M5-P** — pipeline: rigs, vertex weights, clip authoring, animation export
- **M5-R** — runtime: cloning, mixer state machine, corpse persistence
- **M5-V** — verification: pose viewers, live probes, CPU cost measurement
- **P-XX** — performance work from the audit
- **D-XX** — documentation maintenance

## Methodology

Vertical-slice engineering with hard proof at each step before scaling:
minimal rig probe → single creature → all three. Blender-side self-validation
(pose sampled at two frames before export) after discovering silent export
failures. Freeze-time pose harnesses for clip content verification because
swiftshader wall-clock distortion makes real-time capture unreliable. Live CDP
object probes for runtime state machine verification. CPU cost measured as
mixer+matrixWorld delta against matrixWorld-only baseline.
