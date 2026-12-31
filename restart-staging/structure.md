# Proposed restarted project structure

**Status:** draft v0.1 · 2026-12-21
**Scope:** minimal browser-first implementation structure for the FPS horror Bomberman vertical slice

## Technology direction

- Browser-first. No native/exe packaging in the initial plan.
- TypeScript + Vite + Three.js.
- Pointer Lock API for first-person controls.
- Pure TypeScript deterministic gameplay core independent of renderer.
- Vitest for gameplay-core tests.
- No backend/server package for the single-player slice.
- Baku/Blender used only as an external offline asset-authoring tool; generated runtime assets are exported and validated before use.

Browser is technically sufficient for this scope: WebGL rendering, pointer lock, spatial audio and local asset delivery all support a small single-player FPS map. An exe becomes relevant only if browser asset/memory/performance limits or distribution requirements prove impossible after measurement.

## Proposed tree

```text
apps/
  game/
    index.html
    package.json
    vite.config.ts
    src/
      main.ts
      app/
      render/
      input/
      audio/
      ui/
      world/
    test/
packages/
  game-core/
    package.json
    src/
      grid/
      rules/
      sim/
      rng/
    test/
  maps/
    package.json
    src/
      reactor-service-deck.ts
      schema.ts
    test/
tools/
  asset-pipeline/
    package.json
    src/
    test/
  baku-authoring/
    README.md
    scenes/
    scripts/
assets/
  source/
    README.md
  generated/
    README.md
docs/
  game-design/
  technical/
  WorkSession/
restart-staging/
```

## Module ownership

### `packages/game-core`

Owns the authoritative rules model:

- tile grid and logical entity positions;
- bomb placement, fuse, blast propagation, chain reactions;
- soft-block destruction and powerup reveal;
- enemy contact/death rules;
- exit reveal/unlock/completion;
- timer/lives/round state;
- deterministic fixed-step simulation and seeded layout resolution.

It must not import Three.js, DOM APIs, audio, assets or browser input. The same simulation should be testable in Node without rendering.

### `packages/maps`

Owns data-driven map definitions and validation:

- tile dimensions and legend;
- hard/soft/floor layout;
- spawn positions;
- enemy spawn definitions;
- powerup placement seed/config;
- exit candidate rules;
- metadata needed by renderer asset mapping.

Map data is versioned. The first map is `reactor-service-deck.v0`.

### `apps/game`

Owns browser integration:

- pointer lock and input capture;
- first-person camera/capsule movement;
- interpolation/presentation of core state;
- Three.js scene, materials, lighting and effects;
- HUD/pause/death/victory shell;
- audio playback;
- asset loading and runtime performance behavior.

High-frequency simulation/render state must not depend on React or framework rendering. If a UI framework is introduced later, it stays outside the render loop; the first slice can use plain DOM HUD to minimize surface.

### `tools/asset-pipeline`

Owns validation/optimization of generated runtime assets:

- GLB validation;
- texture/mesh budget reports;
- reproducible conversion outputs;
- manifest generation.

It must not hand-edit generated artifacts.

### `tools/baku-authoring`

Owns human/agent-authored Baku/Psychoscript inputs and source scene organization. It is not a runtime dependency. Outputs flow through `assets/generated` and the asset pipeline.

## Simplifications relative to the old project

- no realtime/account/settlement services;
- no PostgreSQL or Docker requirement;
- no shared network protocol;
- no multiplayer reconciliation;
- no Web3 boundary;
- no React requirement for the first playable slice;
- no speculative asset conversion before actual source assets exist.

## Verification baseline

Once scaffolded, root checks should be:

```sh
pnpm build
pnpm lint
pnpm typecheck
pnpm test
```

Additional browser smoke/playability checks are added only after the first executable shell exists.
