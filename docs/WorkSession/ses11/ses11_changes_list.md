# ses11 — changes list

## M4 — content assets (commit 0b623cc)

- `tools/baku-authoring/scripts/reactor-props.js` — scene extended with four
  powerup props (PowerupBomb/PowerupFlame/PowerupSpeed/PowerupKick — bomb,
  star, chevrons, boot silhouettes), ExitHatch airlock door with state lamps,
  WallRibV/WallRibH/WallPanel wall modules; objects rearranged into rows.
- `tools/baku-authoring/build-reactor-props.mjs` — preview camera adjusted for
  the enlarged scene.
- `apps/game/src/render/reactor-props-glb.ts` — factory extended:
  `createPowerupProp(type)`, `createExitHatch()`, wall geometry extraction.
- `apps/game/src/render/reactor-renderer.ts` — exit hatch GLB replaces the
  torus/cylinder marker (lamp materials swapped by locked/unlocked state);
  powerup props replace octahedron crystals (procedural fallback retained);
  wall rib/panel modules integrated into static blocks.
- `apps/game/src/render/procedural-textures.ts` — floor texture reworked as a
  2x2 rotated patch (seeded), repeat halved — kills tiling monotony.
- `apps/game/props-visual-test.html` — NEW: visual verification harness driving
  the real ReactorRenderer with a hand-built state, URL-parameterized.
- `assets/source/reactor-props.blend`, `assets/previews/reactor-props.png` —
  regenerated (20828 tris).

## M6.1 — connection rate limiting (commit 740436a)

- `apps/server/src/connection-gate.ts` — NEW: per-IP sliding-window admission
  gate, extracted for unit-testability.
- `apps/server/src/index.ts` — gate checked at upgrade time before the
  websocket handshake completes; hello-timeout reaps connections that never
  send hello; limits env-configurable (MAX_CONNECTIONS_PER_IP_PER_MINUTE=12,
  HELLO_TIMEOUT_MS=10000); refusals journaled.
- `apps/server/test/connection-gate.test.ts` — NEW: 4 unit tests (window limit,
  per-IP independence, window slide, stale IP eviction).

## M6.2 — bundle code-splitting (commit 5e22174)

- `apps/game/src/app/create-game-app.ts` — solo/deathmatch modes behind dynamic
  imports with prefetch right after menu paint; buttons disable during load and
  re-enable on failure; initial bundle 743kB → 25kB.

## Playtest package (uncommitted at session close, committed with docs)

- `docs/playtest-checklist-m7.md` — NEW: playtest organization and observation
  checklist (A–I) covering the megaplan open questions.
