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

## Post-release polish round (user-driven iteration)

User accepted the animations in-game, then reported three issues in sequence,
all fixed and deployed same-session:

1. **Move animation frozen** (commit a0f47bc) — crossfade flip-flop, see P9.
2. **Floating white discs** (commit d0c7d1a) — suckers/eyes/veins were
   blanket-bound to BodyBone; first fix (positional nearest-bone) cured
   suckers but broke eyes — tentacle root bones pass inside the body near
   the face, so positional nearest is anatomically blind. Final fix: creator
   knowledge — suckers weighted at creation from the generator's own spine
   parameters, everything else is body anatomy and keeps BodyBone (commit
   b7bc9d4).
3. **Wing-flapping gaits** (commit d0c7d1a) — shared sine wave replaced with
   per-creature locomotion: walkers step in alternating lift-and-sweep
   groups, the slime oozes peristaltically with a ground-hugging relay.
   User verdict after deploy: "двигаются приятно".

**Perf follow-up** (commit d58bfa2): creature triangles 111k → 64k by voxel
size 1.5x — the three body masses carried 77% of creature triangles; visual
comparison at close range shows no quality loss. User-reported FPS in solo
after animation: 60-100 (baseline was 144) — attribution unresolved, see
open questions.

## Open questions for the user

- FPS 60-100 vs 144 baseline: same-scene measurement needed (the drop far
  exceeds the measured 0.32ms CPU cost — suspects: measurement context,
  skinned-mesh shadow-pass vertex cost, or browser cap behavior).
- Advanced enemy behaviors: design direction (chase/wall-pass/spawner
  archetypes classic-canon offers).
- Shadow-map 2048→1024 tradeoff for weaker machines: quality call.

## Advanced enemy behaviors + shadow lever (final round, deployed)

User-directed design from the classic-canon menu: chase yes, wall-pass no,
spawner reworked into a boss trigger.

- **Crawler line-of-sight chase** (commit 3f8a25f): corridor-aligned clear
  LOS turns the crawler toward the player at tile centers and multiplies
  its speed by 1.5 while visible. Implementation notes: LOS is tile-based
  (hard tiles and soft blocks break it, bombs do not — monsters pass
  through bombs); the direction override sits inside chooseEnemyDirection
  ahead of the random fallback; speed multiplier is a ruleset field.
  Deathmatch monsters intentionally unchanged — separate simulation,
  PvP balance was not in scope.
- **Broodmass boss trigger** (same commit): broodmass entries in solo maps
  became boss spawn points. The boss arrives when the last non-broodmass
  hostile dies, immune to explosions still burning at that moment (the
  punisher pattern — otherwise a chain reaction could kill it unseen).
  The exit stays locked until the boss falls, so "clear the deck" now has
  a finale. HUD objective line + three-note descending stinger announce it.
  Live evidence: warp-300 capture shows HOSTILES 7, not 8.
- **Test-suite adaptation lesson**: existing broodmass-mechanics tests
  relied on initial spawning. Broodmass-only maps still work naturally
  (boss arrives on tick 1), but tests injecting explosions before the
  first step hit the spawn-immunity shield — they now step once first via
  a simWithBoss helper. Two tests were passing VACUOUSLY (missing boss
  meant assertions on empty collections) — split honestly per type.
  92/92 green.
- **Shadow map 1024** (commit 0340a64): user accepted the tradeoff for
  weak machines. Swiftshader capture shows no acne/blockiness, but final
  judgement belongs to in-game viewing.

Both commits deployed byte-exact (index-BdNE3_hx.js) and pushed.

## Restart regression fix (commit after shadow lever)

User report: soft blocks invisible after restarting a round (R), though
still present physically. Root cause class — renderer bookkeeping outliving
the scene it describes: build() clears the scene but instanced soft-block
keys, bucket meshes, slime-trail groups, and hit-flash memory persisted.
Blocks rendered as air because orphaned InstancedMeshes were never
re-added; trails suppressed as "unchanged". Fixed by resetting all
per-round sync state in build() and marking bucket meshes with
sharedPropGeometry. General lesson recorded: when a scene-graph rebuild
detaches objects, every sync-side tracker keyed on those objects must be
reset in the same rebuild path — audit bookkeeping fields against the
reset list, not just the object maps.
