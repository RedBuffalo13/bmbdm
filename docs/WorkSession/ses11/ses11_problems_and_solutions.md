# ses11 — problems and solutions

## P1. CRLF trap in authoring tools (recurrence of the ses10 lesson)

`tools/baku-authoring/scripts/reactor-props.js` is legitimately CRLF in the
repo (historical — 76 files repo-wide are CRLF). Python patches written with
LF silently converted the whole file, which would have polluted the diff with
a full-file line-ending change. Solution: patches detect and preserve the
file's existing line endings; wholesale normalization was considered and
rejected as out-of-scope churn. `reactor-props-glb.ts` (LF file) was kept LF.

## P2. Preview camera blind to new scene objects

First regeneration produced a byte-identical preview PNG — the new powerup/exit
objects sat outside the original camera frame. Diagnosed by file size equality;
fixed by rearranging the scene into rows and adjusting the camera in the build
script. Lesson: a visual pipeline artifact that does not change is a signal,
not a coincidence.

## P3. In-game verification without gameplay

The renderer cannot be exercised through normal gameplay in headless
automation (pointer lock, input timing). Solution: `props-visual-test.html` —
a harness page driving the real ReactorRenderer with a hand-built game state,
parameterized via URL query. Combined with headless Chrome screenshots and
programmatic pixel scans (the exit hatch red-lamp bounding box was located by
scanning for saturated red pixels), this gave state-level evidence: locked vs
unlocked lamp colors confirmed distinct, all four powerup silhouettes readable
in-engine, bomb readability preserved against the new ribbed walls.

## P4. Rate-limit gate needed extraction for testability

The admission logic initially lived inline in `index.ts`, which is not
importable (it boots on import). Rather than subprocess-testing the whole
server, the sliding-window gate was extracted to `connection-gate.ts` as a
small class with injectable time — 4 fast unit tests cover window semantics.
Limits became env-configurable following the existing MAX_ROOMS pattern.

## P5. FPS baseline cannot be measured in automation on this machine (UNRESOLVED — deferred)

Every automated harness hit rAF throttling, proven by control measurements
(empty rAF loop rates in the same environment):
- Electron browser preview: caps at ~40fps (control 39.7) — shell artifact.
- Spawned Chrome/Edge windows: fresh profiles open first-run tabs, parking the
  game in a throttled background tab; forced-foreground + `--app` mode improved
  but did not cure it (control 11.3fps even when focused/maximized).
- Chrome fresh-profile navigation to prod failed outright with
  `net::ERR_BLOCKED_BY_CLIENT` on the document — probably endpoint/AV
  interference with HTTP traffic in Chrome specifically (curl and the Electron
  shell reach prod fine).
The persistent throttle across all harnesses suggests the machine's display
session state throttles rendering globally for automation. Hardware-independent
load facts ARE established (solo mode: ~294–397 draw calls, ~505–560k
triangles, heap 15–22MB, RTX 2060). The FPS number itself is deferred: the
playtest checklist (item H) asks the user for a 1-minute manual F3-overlay
reading, and deathmatch clients auto-report perf to journald — real multi-machine
baseline arrives with the M7 playtest telemetry. M5 creature animation remains
gated until then.

## P6. Flaky randomize test under full-suite load

One full-suite run failed `packages/maps/test/randomize.test.ts` (1/23,
39s duration vs 12.5s isolated). Isolated re-run passed 23/23; the following
full run passed entirely. Assessment: resource-contention flake (parallel
workers on an exFAT drive), not a regression — no code in that package changed
this session. Worth watching if it recurs in CI.
