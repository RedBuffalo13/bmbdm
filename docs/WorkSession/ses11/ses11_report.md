# ses11 — report

## Result

Closed successfully. Production deployed and verified with M4 content, M6.1
rate limiting, M6.2 code-splitting. Three commits, CI green (`5e22174`).
Backup `/opt/bmbdm-prev-20270102-010427`.

## Verification evidence

**Build/lint/typecheck/test** — all exit 0 on final state; full monorepo suite
green (one flaky randomize test in an intermediate run, passes isolated and in
the final full run — see problems P6).

**M4 visual acceptance** — headless in-engine screenshots via the harness:
four powerup silhouettes readable; exit hatch locked (red lamps) vs unlocked
(green lamps) confirmed by programmatic pixel scan; bomb readability preserved
against ribbed walls. `assets:check` QA gate green (3 files, 17.5MB, no
unsupported files).

**M6.1 live verification** — 14 rapid connections from one IP to prod:
exactly 12 accepted, 2 refused; server journald shows matching lines
`[rate-limit] connection refused ip=… (12/min)` x2. Per-IP sliding window and
journaling confirmed end-to-end.

**M6.2 verification** — production build chunks: `index` 25.2kB initial
(was 743kB single chunk), `reactor-renderer` 707kB lazy, mode chunks 3.8/17kB.
Static-serve test of the production build: server request log shows menu loads
initial chunk only, prefetch pulls both mode chunks + renderer within ~2s, and
`?mode=solo` lazy-entry loads solo-mode + renderer + GLB assets correctly.
Public prod serves all new chunks (200) — bundle hash `index-D3-Idtdm.js`.

**Deploy** — fresh build before deploy (ses10 lesson applied); remote sha256
match; loopback health `protocolVersion: 5`; service active.

## Megaplan status

| Phase | Status |
|---|---|
| M0–M3 | closed in ses10 |
| M4 content assets | **closed** — committed, deployed, visually verified |
| M6.1 rate limiting | **closed** — committed, deployed, live-verified |
| M6.2 bundle split | **closed** — 743kB → 25kB initial, verified |
| M5 creature animation | **still gated** — FPS baseline not established (P5) |
| M7 playtest | **ready** — checklist `docs/playtest-checklist-m7.md` written |

## Honest caveats

- FPS baseline unresolved: automation throttles rAF on this machine in every
  harness tried (control measurements prove environment, not game). Load facts
  are established (draw calls, triangles, heap); the rate number awaits the
  user's manual reading or playtest telemetry. M5 stays gated.
- Hello-timeout close path has no journal line (only the rate-limit refusal
  is logged). Accepted as sufficient: the abuse signal is the refusal log.
- Wall modules/floor/powerups verified in the harness scene, not in a live
  multiplayer match — same render path, but the playtest is the real gate.

## Next starting point

M7 playtest with the user (checklist ready) — it double-duties as the FPS
baseline source via automatic perf-reports. After telemetry: M5 gate decision,
balance iteration. Nothing blocks the playtest.
