# Development plan — FPS horror Bomberman

**Status:** working development plan v0.8 · 2026-12-26
**Scope:** current state and forward gates after the playable solo slice, networked DeathMatch slice, realistic reactor material/prop pass, detailed creatures, articulated player-suit pass and lightweight public test deployment

## Current implementation status

Complete or implemented in first-slice form:

- safe project restart and verified portable Baku installation;
- deterministic classic-rules solo core and 13×11 molten reactor service deck;
- browser first-person controller, procedural reactor blockout, blast-lane projection, HUD and WebAudio;
- deterministic 1–4 player DeathMatch core and symmetric 26×22 arena;
- authoritative WebSocket server, versioned protocol, browser networking, interpolation and lightweight local movement prediction;
- colored player-suit rendering with a reproducible 17-bone skinned Baku GLB, procedural locomotion, first-person visibility accommodation and a compatible procedural fallback integrated into DeathMatch;
- upgraded procedural reactor materials/lighting plus Baku-generated cargo, organic-blockage and plasma-charge props integrated into solo and DeathMatch;
- a systemd-managed public test deployment at `http://38.180.106.158/` serving static client files and `/ws` from one Node process, with gzip static assets and WebSocket permessage-deflate;
- full build/lint/typecheck/test verification.

Not yet proven:

- multiplayer feel under real user input and internet latency;
- DeathMatch arena balance, monster density and respawn pressure;
- final horror-realism environment art and creature animation;
- durable multiplayer stability over repeated internet play sessions; the fresh 2026-12-26 redeploy passed a stable short probe, but longer evidence is needed.

## Phase 0 — Safe restart and tooling gate

Complete. Baku is installed externally at `F:/Baku`, old implementation was removed after explicit confirmation, and harness/settings survived.

## Phase 1 — Rules-first playable core

Complete. Solo rules are deterministic and regression-tested without Three.js/browser dependencies.

## Phase 2 — First-person controller and blockout

Complete. The user completed the first solo level successfully in browser.

## Phase 3 — Gameplay readability pass

Initial implementation exists: bomb pulse, blast-lane floor projection, distinct materials, enemy audio cues, chain feedback, death/victory/restart and pointer-lock pause.

Remaining gate: tune exact readability through repeated playtests, then decide accessibility toggles for reduced flash/shake and brighter danger lanes.

## Phase 4 — Molten reactor art direction blockout

Initial implementation exists: procedural industrial/organic materials, ceilinged corridors, molten lighting, fog, flashlight, reactor ambience, Baku cargo/organic/plasma props and textured plasma blast treatment.

Remaining gate: extend validated generated assets to the exit and wall/rib modules without losing bomb readability, then improve creature motion within the same performance constraints.

## Phase 5 — Baku asset-authoring pipeline

Three asset slices exist:

- `pnpm run assets:player-suit` regenerates the 17-bone skinned pressure-suit source `.blend`, runtime `.glb` and preview `.png`;
- `pnpm run assets:reactor-props` regenerates source `.blend`, runtime `.glb` and preview `.png` for cargo crates, organic blockages and the plasma charge;
- `pnpm run assets:reactor-creatures` regenerates source `.blend`, runtime `.glb` and preview `.png` for simple, slime and broodmass creatures;
- export quality gates reject degenerate/non-manifold geometry;
- runtime suit/prop/creature loaders validate object/material contracts and fall back to procedural visuals if GLBs cannot load;
- generated GLBs are staged in `tmp/baku-authoring/` and copied into `assets/generated/runtime/` only after validation.

Next asset priorities:

1. controlled frame-time/draw-call benchmark before heavier visual complexity;
2. maintenance exit hatch/airlock;
3. hard-wall/rib modules and floor detail modules;
4. powerup prop pass;
5. creature animation/rigging after creature gameplay mechanics are decided.

Gate: generated runtime assets load in browser, fit budgets and regenerate without manual edits.

## Phase 6 — Multiplayer DeathMatch hardening

First networked slice exists and the user completed a real two-player playtest successfully. Remaining work in priority order:

1. broader 3–4 player playtesting and input feel under latency, including whether stored-input rollback/replay is needed;
2. bomb placement/frags/respawn readability in first person;
3. arena balance: soft-block density, powerup positions, monster count and spawn pressure;
4. snapshot payload measurement and controlled frame-cost measurement;
5. reconnect handling, round-ready flow and multiple-room lifecycle only after the single-room loop is fun;
6. hosting provider/region/domain/TLS decision. The first public test host was redeployed after a full server reset; the new short measurement showed about 201 ms with 0/20 ICMP loss and stable snapshot delivery, but the earlier Session 6 path showed severe intermittent loss. Collect real play-session evidence before deciding whether a better host or route is still required.

Gate: two or more real players can complete several rounds and understand why each death/frag happened. Connection drops caused by network infrastructure must be treated as infrastructure evidence, not as gameplay balance evidence.

## Phase 7 — Horror-realism polish

Only after solo and DeathMatch readability work:

- controlled/baked lighting strategy;
- volumetric haze/steam/sparks within budget;
- plasma explosion shader/effect pooling;
- heat distortion or reactor flicker where affordable;
- spatial audio mix;
- creature motion/behavior presentation;
- character-suit material/animation polish;
- camera impact feedback with comfort toggles.

Gate: horror mood improves without reducing rule readability or interactive performance.

## Phase 8 — Vertical-slice hardening

- deterministic regression tests for core rules;
- browser/server smoke tests;
- performance measurement on target hardware;
- asset-size audit;
- input/remap/accessibility pass;
- restart and round-flow polish;
- closeout documentation and next-step decision.

## Dependency/ordering rule

Do not start final art generation before bomb danger and player silhouette readability are proven. If danger cannot be read in first person, more visual detail will make the game worse rather than better.

## Open design decisions

1. Whether Shift/speed modifier is needed after multiplayer movement playtesting.
2. Whether the wrist/helmet schematic is needed after readability testing.
3. Whether timeout pressure in solo is fair in first person.
4. Whether enemies need richer presentation/AI after the visual pass.
5. Whether to add stricter classic penalties for bombing a revealed exit and destroying revealed powerups.
6. Whether player-player body blocking should remain excluded after DeathMatch playtesting.
7. Whether lightweight prediction is sufficient for LAN/internet or full rollback/replay is required.
