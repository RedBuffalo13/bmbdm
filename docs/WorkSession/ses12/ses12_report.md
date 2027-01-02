# ses12 — report

## Result

Closed successfully. M5 creature skeletal animation implemented end-to-end
(path A — the pipeline-limits experiment the user ordered), soft-block
instancing shipped, production deployed and verified. Commits `4e03e4d`,
`87434ed` pushed; backup `/opt/bmbdm-prev-20270102-142000`.

## Verification evidence

**Checks** — `pnpm typecheck` exit 0; `pnpm lint` exit 0; `pnpm test` green
(164 tests baseline held throughout).

**Pipeline proof** — minimal-rig probe first: `TENTACLE BONE MOVES: YES` in
three.js with 0.59-unit tip swing. Real GLB: 9 clips load in three.js,
SimpleMove displaces a tentacle tip 0.57 units, death clips carry squash
tracks. Animations survive the compression stage (verified in the staged
6.6MB artifact, not just the raw export).

**Visual proof** — freeze-time pose viewer: death squash-splat dramatic and
readable (flattening with tentacles splayed), move gaits distinct for simple
and broodmass, rest pose intact. The wall-clock distortion of swiftshader made
real-time capture useless; pose-freezing is the correct instrument (P5).

**Runtime proof** — live CDP probes: corpse present at probes 0/1, removed
exactly at death-clip+linger expiry; state transitions verified on object
internals rather than pixels (P6).

**CPU cost** — worst-case 12 creatures: mixer+matrixWorld 0.459ms/frame vs
matrixWorld-only 0.137ms → animation cost ~0.32ms/frame ≈ 4.5% of the 144fps
frame budget — inside the ≤10% M5 acceptance envelope. User F3 confirmation
on the same scene is the closing measurement.

**Instancing proof** — 48-block harness scene: 52 total draw calls where the
legacy path needed ~360 (48 × ~3.5 parts × main+shadow passes); cargo and
organic variants visually correct — positions, rotation variety, per-part
materials.

**Deploy** — remote sha256 match; bundle hash `index-D8Sjid6Q.js` identical
prod/local; `reactor-creatures.glb` byte-exact (6,623,268 bytes both sides);
loopback health `protocolVersion: 5`; service active.

## Megaplan status

| Phase | Status |
|---|---|
| M0–M4, M6 | closed in ses10/ses11 |
| **M5** | **closed this session** (user F3 confirmation pending) |
| M7 playtest | awaiting user organization — checklist ready since ses11 |

## Pipeline limits discovered (the experiment's research yield)

1. `ba.export.glb` is a current-frame exporter — never animations (P1).
2. Pose bones default to quaternion — euler keyframing silently no-ops (P2).
3. Pose transforms are bone-local, Y along the bone — world-axis intuition
   produces invisible results (P3).
4. StructRNA invalidation at every mode/object boundary — names, not
   references (P4).
5. NLA-stash is the multi-clip export path; ring-blended weights make tube
   skinning mechanical, no weight painting needed.
6. Operational: run deploy upload directly with `py`, never under pnpm (P7).

## Remaining backlog

- Perf audit leftovers, assessed honestly: creature triangle density
  (`Icosphere.014` ≈ 35k tris — half the scene) needs a pipeline re-authoring
  round, deferred as its own phase; shadow-map 2048→1024 is a quality
  tradeoff for the user to call; matrix-freeze and allocation micro-opts are
  sub-50µs, not worth the churn at current headroom.
- Classic-rules backlog correction: exit-bombing penalty and powerup
  destruction by blasts have been implemented since the initial commit — the
  context-cache entry was stale and is corrected. Only "advanced enemy
  behaviors" remains, and it is design space needing user direction.
- M7 playtest (user organizes), mobile/touch testing (postponed by user).
