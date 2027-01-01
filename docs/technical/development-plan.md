# Development plan — FPS horror Bomberman

**Status:** working development plan v1.0 · 2027-01-01
**Scope:** current state and forward gates after the playable solo slice, networked DeathMatch slice,
multi-room matchmaking/queue/chat architecture, hardened public deployment and the M0–M7 megaplan
adopted on 2027-01-01.

## Current implementation status

Complete or implemented in first-slice form:

- safe project restart and verified portable Baku installation;
- deterministic classic-rules solo core and 26×22 molten reactor service deck;
- browser first-person controller, procedural reactor blockout, blast-lane projection, HUD and WebAudio;
- deterministic 1–4 player DeathMatch core and symmetric 26×22 arena with four-fold mirrored
  soft-layout randomization;
- authoritative WebSocket server, versioned protocol v4, browser networking, interpolation and
  lightweight local movement prediction;
- **multi-room architecture**: RoomManager with hybrid matchmaking (auto-fill + shareable coded
  rooms isolated from auto-fill), MAX_ROOMS=6 capacity (24 players), FIFO waiting queue with live
  position updates, per-room arena chat (chat protocol v2), lobby chat, server heartbeat;
- monster attack mechanics: crawler poison slime trails, broodmass slime bombs and 3-hit durability;
- colored player-suit rendering with a reproducible 17-bone skinned Baku GLB, procedural locomotion,
  first-person visibility accommodation and a compatible procedural fallback;
- upgraded procedural reactor materials/lighting plus Baku-generated cargo, organic-blockage and
  plasma-charge props;
- **hardened public deployment** at `http://38.180.106.158/`: SSH key-only auth, ufw default-deny,
  dedicated nologin service user, canonical systemd unit in repo synced every deploy, operational
  journald logging of room/join/leave/queue lifecycle, ed25519-keyed deploy pipeline;
- merged single-process safety-hook topology (project harness);
- public repository at GitHub RedBuffalo13/bmbdm with bilingual README;
- full build/lint/typecheck/test verification — 147 tests.

Not yet proven:

- multiplayer feel under real user input and internet latency with 3–4 real players;
- client frame rate under full load (4 players × detailed suits + monsters) — never measured;
- DeathMatch arena balance, monster density and respawn pressure;
- durable multiplayer stability over repeated internet play sessions;
- creature animation (monsters currently slide without skeletal animation).

## Megaplan M0–M7 (adopted 2027-01-01)

Design decisions taken by user fiat, to be validated by playtest evidence:

| Question | Decision |
|---|---|
| Bomb kicking | Classic powerup (4th powerup type) |
| Body blocking | **Enabled** — players physically block each other (ruleset flag for rollback) |
| Reconnect | Slot + round progress (frags/deaths preserved, base loadout on return) |
| Domain/TLS | **Excluded** — game stays on IP deployment |
| Creature animation | Included as late phase M5 |
| Wrist schematic | **Rejected** — concept requires diegetic readability without a minimap |
| Solo timeout fairness | Keep current classic pressure-spawn model |

### M0 — Documentation actualization (this document)

### M1 — Instrumentation and CI

Client perf telemetry (FPS/1% low/draw calls/triangles behind `?debug`, F3 toggle, end-of-round
`perf-report` to server), round-end statistics lines in journald, GitHub Actions CI.
**Why first:** every later phase needs this evidence base; creature animation (M5) is forbidden
from starting without an FPS baseline.

### M2 — Reconnect + round-ready flow (protocol v5)

Slot-holding reconnect with per-slot reconnect tokens (60s grace, frags/deaths preserved, base
loadout on return) and a minimal ready flow replacing the automatic round reset.
Files: `packages/net-protocol` (v5 contracts), server room-manager/deathmatch-room/index,
client deathmatch-socket/deathmatch-mode.

### M3 — Gameplay depth

Bomb kicking as the 4th classic powerup type (sliding bombs, fuse keeps ticking, explosion from
resting tile) and player-player body blocking (circle-circle separation pass, deterministic slot
order, ruleset flag `playerBodyBlocking` default-on for playtest rollback).
Files: game-core simulations, grid types/ruleset, maps powerup pools, renderer sub-tile sliding,
audio. Shares protocol v5 with M2 (`BombSnapshot.sliding`).

### M4 — Content assets

Exit hatch/airlock, wall/rib and floor detail modules, powerup props (4 types incl. bomb-kick) —
through the existing Baku pipeline with regeneration QA gates.

### M5 — Creature animation (expensive late phase)

Rigging and clips for shambler/crawler/broodmass through Baku; `THREE.AnimationMixer`
infrastructure from scratch; FPS regression budget ≤ 10% vs the M1 baseline.

### M6 — Infrastructure

Connection-level rate limiting, bundle-size code splitting (initial 576kB minified target).

### M7 — Playtest package and balance iteration

Playtest checklist for 3–4 real players tied to the former open questions; telemetry analysis;
ruleset/balance iteration by evidence. **Validates or rolls back the body-blocking fiat.**

## Historical phases 0–8 (superseded baseline, completed or absorbed)

- Phase 0–2 (restart, rules core, first-person controller): complete.
- Phase 3 (gameplay readability): initial implementation exists; tuning continues through M7
  playtests rather than a separate gate.
- Phase 4–5 (art direction, asset pipeline): three asset slices regenerable; remaining asset work
  absorbed into M4; creature animation split out as M5.
- Phase 6 (DeathMatch hardening): multi-room/matchmaking/queue/chat completed beyond original
  scope in Session 9; remaining work redistributed into M1 (measurement), M2 (reconnect/round
  flow), M7 (playtesting). Hosting decision closed: stays on the current IP host, no domain/TLS.
- Phase 7 (horror-realism polish): still gated — starts only after M7 evidence confirms
  readability, and budget-checked by M1 instrumentation.
- Phase 8 (vertical-slice hardening): partially absorbed into M1.3 (CI) and M6; accessibility
  pass remains open within M7+.

## Dependency/ordering rule

Do not start final art generation before bomb danger and player silhouette readability are proven.
If danger cannot be read in first person, more visual detail will make the game worse rather than
better. M5 creature animation additionally requires the M1 FPS baseline first.

## Open design decisions (carried, evidence-gated)

1. Whether lightweight prediction is sufficient or full rollback/replay is required — answer
   after M7 playtest latency evidence.
2. Whether enemies need richer presentation/AI after the visual pass.
3. Whether timeout pressure in solo feels fair — playtest question, model stays classic meanwhile.
4. Accessibility toggles scope (reduced flash/shake, brighter danger lanes) — after M7.
