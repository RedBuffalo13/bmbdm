# ses12 — changes list

## Commits

| Commit | Subject |
|---|---|
| `2601e49` | docs: repair accumulated documentation debt — architecture, map, index |
| `4e03e4d` | feat(render): skeletal creature animation — rigs, clips, mixer state machine — M5 |
| `87434ed` | perf(render): instance soft-block props — draw calls collapse |

## M5 pipeline (`tools/baku-authoring/scripts/reactor-creatures.js`)

1. Chain rigs for tentacles/pseudopods built along the tube spine points the
   geometry is generated from; jaw bones and a BodyBone per creature; three
   armatures (Simple/Slime/Brood), 26 skinned meshes at 30–35 joints each.
2. Mechanical ring-blended vertex weights — tubeMesh ring i occupies vertices
   `[i*radialSegments, (i+1)*radialSegments)` in creation order plus two cap
   centers, so chain weights are computed, not painted.
3. Nine programmatic clips `{Simple,Slime,Brood} × {Idle,Move,Death}` —
   Simple 93 channels, Slime 90, Brood 105; death clips 1.5s squash-splat
   (scale-Y 1.0→0.25, scale-X→1.35, sink to ground) authored in bone-local
   space after the axis lesson (P3).
4. Export switched to `bpy.ops.export_scene.gltf` with animation sampling;
   native `ba.export.glb` kept as QA sidecar. Animations verified in both the
   raw 11.2MB and the compressed staged 6.6MB GLB (111146 tris, 70752 verts).

## M5 runtime

5. `apps/game/src/render/reactor-creatures-glb.ts` — rewritten around
   `ReactorCreatureInstance`: SkeletonUtils cloning (plain clone keeps the
   skeleton bound to the shared template), per-instance AnimationMixer,
   `setAnimState("idle"|"move"|"death")`, `setMoveRate()`, exposed
   `deathClipSeconds`.
6. `apps/game/src/render/reactor-renderer.ts` — dt-based mixer updates in
   `syncEnemies`, death detection on the alive transition, corpse persistence
   through death clip + 1.8s linger (`enemyDeathTimestamps`,
   `enemyMotionMemory`, `CORPSE_LINGER_MS`), anti-slide playbackRate =
   measured speed / reference speed (shambler 1.15, crawler 1.55, broodmass
   0.85 tiles/sec).

## Performance

7. Soft-block instancing: 14 InstancedMesh buckets (cargo/organic × 2 variants
   × 3–4 parts) rebuilt on block-set changes instead of per-block cloned
   groups. `blockParts()` factory method extracts per-part
   geometry/material-name/baked-transform triples; material overrides applied
   per bucket. Harness scene with 48 blocks: 52 draw calls where the legacy
   path needed ~360.
8. `apps/game/blocks-visual-test.html` — instancing verification harness.

## Test harnesses (untracked pattern, like props-visual-test)

9. `apps/game/creature-anim-test.html` — frame-driven animation harness.
10. `apps/game/creature-pose-test.html` — freeze-time pose viewer.

## Documentation maintenance round (commit `2601e49`)

11. `multiplayer-architecture.md` v1.2→v2.0 — was materially false (protocol
    v3, one room per process, "reconnect unimplemented"); now matches v5
    reality: RoomManager/queue/coded rooms, reconnect flow, ready flow,
    layered rate limiting, chat channel — 11 point replacements verified
    against code.
12. `architecture.md` v2.5→v3.0 — exclusions trimmed to real ones
    (accounts/persistence/spectator), server section rewritten; CRLF line
    endings preserved after catching the normalization trap pre-commit.
13. `code-map.md` v5.1 — 10 missing files mapped (perf-monitor, perf-overlay,
    debug-handle, room-manager, chat-service, chat-socket, chat-panel,
    net-protocol/chat, slime-trail-mesh, render-preview-views) plus reconnect
    updates; programmatic rescan: 0 unmapped of 69 source files.
14. `code-index.md` v5.0 — v5 protocol surface, ConnectionGate, perf symbols,
    164-test baseline, live rate-limit verification note.
15. `ses_summary.md` — descriptive ses11 title; `tmp/` hygiene 530→190MB.
