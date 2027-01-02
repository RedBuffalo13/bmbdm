# Project architecture

**Status:** implemented architecture baseline v3.0 · 2027-01-02
**Scope:** browser-first FPS horror Bomberman workspace, including solo mode, authoritative multiplayer DeathMatch, public test deployment, and the offline Baku asset pipeline

## Technology direction

- Browser-first game client: TypeScript, Vite, Three.js, Pointer Lock API and plain DOM HUD.
- Deterministic TypeScript gameplay core independent of renderer, DOM, transport and audio.
- Node.js WebSocket server for authoritative 1–4 player DeathMatch.
- Vitest for rules, protocol, map and server-room regression tests.
- Baku/Blender only as an external offline asset-authoring tool; generated runtime assets are exported and validated before use.

Browser delivery is sufficient for the current slice. Native packaging remains a later distribution decision, not a current requirement.

## Implemented tree

```text
apps/
  game/
    src/
      app/          mode dispatcher, solo mode, DeathMatch mode
      input/        pointer-lock input
      net/          WebSocket client, interpolation, local motion prediction
      render/       Three.js reactor renderer and player-suit models
      audio/        procedural WebAudio direction
      ui/           solo and DeathMatch HUDs
      world/        logical-to-world transform constants
  server/
    src/            authoritative WebSocket server and DeathMatch room adapter
    test/           room-level regression tests
packages/
  game-core/        deterministic solo and DeathMatch simulations
  maps/             validated solo map and 26×22 DeathMatch arena
  net-protocol/     versioned wire types, validation and serialization
tools/
  asset-pipeline/   runtime asset inventory/validation CLI
  baku-authoring/   repeatable Baku/Psychoscript asset generation
assets/
  source/           editable source scenes such as player-suit.blend and reactor-props.blend
  generated/
    runtime/        curated runtime-ready GLBs served by Vite
  previews/         generated visual inspection renders
docs/               live design, technical and session documentation
```

## Module ownership

### `packages/game-core`

Owns rules truth:

- continuous circular movement and grid collision;
- bomb placement, ownership, pass-through/solidification, fuse and chain reactions;
- cardinal blast propagation and soft-block destruction;
- hidden powerups and their effects;
- enemy/monster movement, contact death, blast death and respawn scheduling;
- solo exit/victory rules;
- DeathMatch player respawn, spawn protection, frag attribution, deaths and round result.

It must not import Three.js, DOM APIs, WebSocket APIs, audio or asset code. Simulations remain testable in Node.

### `packages/maps`

Owns versioned map data and validation:

- solo `REACTOR_SERVICE_DECK_V0` at 13×11;
- multiplayer `REACTOR_DEATHMATCH_ARENA_V0` at 26×22;
- structural validation, connectivity, spawn escape validation, powerup placement and monster-spawn constraints.

### `packages/net-protocol`

Owns the versioned DeathMatch wire contract:

- `NET_PROTOCOL_VERSION` and player accent slots;
- client `hello`/`input`/`ping` messages;
- server `welcome`/`reject`/`player-joined`/`player-left`/`snapshot`/`pong` messages;
- strict parsing, size limits, input clamping and player-name sanitization.

Protocol code is shared by server and browser client but contains no transport implementation.

### `apps/server`

Owns the authoritative realtime process:

- configurable `HOST`/`PORT`, default `127.0.0.1:2567`;
- HTTP `GET /health` readiness endpoint;
- optional static browser-client serving when `STATIC_ROOT` is configured, including precompressed gzip responses and ETag/304 revalidation;
- WebSocket endpoints `/ws` (game) and `/chat` (chat) behind a central upgrade dispatcher, with per-message compression negotiation;
- a `RoomManager` owning up to `MAX_ROOMS` concurrent DeathMatch rooms (capacity four each) with automatic/coded matchmaking and a FIFO waiting queue;
- join/leave membership with 60-second reconnect holds, input sequence validation, fixed-tick simulation and snapshot broadcast every three simulation ticks;
- per-IP connection admission limiting, hello-timeout reaping, per-connection message-size and rate limits.

### `apps/game`

Owns browser integration:

- menu mode selection and direct `?mode=solo` / `?mode=deathmatch` entry;
- solo fixed-step local simulation;
- DeathMatch socket lifecycle, input cadence, snapshot interpolation and local movement prediction;
- Three.js reactor rendering, skinned player-suit/reactor-prop/creature rendering, lighting and effects;
- HUD, scoreboard, round/respawn messages, ping and connection state;
- procedural WebAudio.

The solo simulation remains local. DeathMatch authoritative facts always come from the server; client prediction is presentation-only.

### `tools/asset-pipeline`

Owns runtime asset inventory/validation reports. It does not edit generated artifacts.

### `tools/baku-authoring`

Owns repeatable Baku/Psychoscript inputs and build scripts. `pnpm run assets:player-suit` regenerates `assets/source/player-suit.blend`, `assets/generated/runtime/player-suit.glb` and `assets/previews/player-suit.png` from `tools/baku-authoring/scripts/player-suit.js`. `pnpm run assets:reactor-props` does the same for `assets/source/reactor-props.blend`, `assets/generated/runtime/reactor-props.glb` and `assets/previews/reactor-props.png` from `tools/baku-authoring/scripts/reactor-props.js`. `pnpm run assets:reactor-creatures` regenerates `assets/source/reactor-creatures.blend`, `assets/generated/runtime/reactor-creatures.glb` and `assets/previews/reactor-creatures.png` from `tools/baku-authoring/scripts/reactor-creatures.js`. GLBs are exported first into `tmp/baku-authoring/` and copied into `assets/generated/runtime/` only after geometry QA passes.

## State ownership

- Solo rules state lives in the browser `GameSimulation` instance.
- DeathMatch rules state lives only in the server `DeathmatchSimulation` instance.
- Client interpolation/prediction copies are ephemeral presentation state and never write back authoritative facts.
- GLB suit, reactor-prop and creature assets are runtime content; Baku and Blender are not runtime dependencies. Vite serves `assets/generated/runtime` as static public content but excludes it from file watching so repeatable asset regeneration can replace GLBs on Windows.
- Player-suit locomotion is procedural runtime skeletal posing. The GLB owns mesh/skin/bone/bind-weight data; runtime code owns idle/walk phase, movement blending and spawn-protection emissive state. The local player visual suit has a presentation-only 0.18 m backward offset so compact suit geometry does not obstruct first-person forward visibility; remote suits remain at authoritative positions.

## Public test deployment

A lightweight internet test deployment exists at `http://38.180.106.158/`. The same Node process serves the production browser client, `/health` and `/ws` on port 80. The remote layout is:

- runtime: Node.js `v24.24.0` at `/opt/node-v24.24.0-linux-x64`;
- application: `/opt/bmbdm` with `public/` and `server/`;
- service user: unprivileged `bmbdm`;
- systemd unit: `bmbdm-deathmatch.service`, enabled and configured with `Restart=always`;
- environment: `HOST=0.0.0.0`, `PORT=80`, `STATIC_ROOT=/opt/bmbdm/public`;
- rollback copies: none on the fresh 2026-12-26 installation; future redeploy swaps can create timestamped `/opt/bmbdm-backup-*` directories.

The deployment uses plain HTTP/`ws`; there is no domain, TLS/`wss`, CDN or production reverse proxy yet. After the 2026-12-26 server reset and redeploy, the measured path from this workspace was about 201 ms with 0/20 ICMP loss and a stable 18-second WebSocket snapshot probe. Session 6 had measured severe intermittent loss, so treat current stability as promising but still requiring play-session evidence. Static GLB/JS assets are served gzip-compressed when the client accepts gzip, and WebSocket snapshots can use permessage-deflate.

The local packaging entry point is:

```sh
pnpm run package:deploy
```

It creates `tmp/deploy/bmbdm-deploy/` and `tmp/deploy/bmbdm-deploy.tar.gz` after the normal production build. Upload/swap intentionally remains an operator action because it requires the server credential.

## Deliberate exclusions

- no accounts, persistence, database or spectator mode;
- no Web3 or monetization;
- no production hosting hardening claim, domain or TLS termination;
- no React requirement inside the high-frequency render loop.

## Verification baseline

Root checks are:

```sh
pnpm build
pnpm lint
pnpm typecheck
pnpm test
```

Current production output includes a non-blocking Three.js bundle warning: about **703 kB minified / 180 kB gzip**. Runtime GLBs are separate assets totaling **4,299,284 bytes**: the skinned player suit is **2,063,096 bytes**, the reactor prop pack is **901,304 bytes** and the creature pack is **1,334,884 bytes**.
