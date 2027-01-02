# Multiplayer architecture

**Status:** implemented architecture baseline v2.0 · 2027-01-02
**Scope:** authoritative browser multiplayer for the 1–4 player DeathMatch mode — multi-room lifecycle with matchmaking queue and coded rooms, reconnect recovery, round-ready flow, connection hardening, in-game chat and the lightweight public test deployment

## Direction

The multiplayer slice is server-authoritative:

- a Node.js WebSocket server owns the DeathMatch simulation;
- browser clients send movement/bomb inputs and yaw;
- clients never decide deaths, frags, respawns, monster respawns, powerup effects or round outcome locally;
- deterministic rules stay in `packages/game-core`;
- versioned wire contracts live in `packages/net-protocol`;
- `apps/game` owns input capture, interpolation, prediction, rendering and HUD;
- `apps/server` owns transport, room membership and the authoritative fixed-tick loop.

A lightweight public test deployment now exists at `http://38.180.106.158/`; see `architecture.md` for remote layout and operations facts. It uses plain HTTP/`ws` on port 80 and has no domain, TLS termination, CDN or production reverse proxy. The measured network path from this workspace is high-latency at about 201 ms; after the 2026-12-26 redeploy a short sample showed 0/20 ICMP loss and stable snapshot delivery, but earlier Session 6 samples had severe loss. Reconnect recovery is implemented since protocol v5 (2027-01-01) and verified in production.

## Process/module layout

```text
apps/
  game/          browser client
  server/        authoritative Node.js WebSocket server
packages/
  game-core/     deterministic rules and simulations
  maps/          validated arena data
  net-protocol/  versioned client/server message contracts
```

No database, account service, persistence, matchmaking service or Web3 component exists.

## Server lifecycle

- `apps/server` listens on configurable `HOST` and `PORT`.
- Defaults are `HOST=127.0.0.1` and `PORT=2567`.
- HTTP `GET /health` returns protocol version, player count, simulation tick and uptime.
- When `STATIC_ROOT` is configured, the same HTTP process serves the production browser client with precompressed gzip responses and ETag/304 revalidation.
- WebSocket endpoint is `/ws`; the server offers permessage-deflate compression to clients that negotiate it.
- One server process owns a `RoomManager` with up to `MAX_ROOMS` concurrent rooms (default 6), each with capacity four.
- Joins are automatic matchmaking (first non-full auto room) or coded-room joins via a client-supplied room code; coded rooms are never filled by auto-matchmaking.
- When no room can admit a joiner, the joiner enters a FIFO waiting queue and is admitted as rooms drain; queue position is pushed to the client.
- The first free slot is assigned on join; slot accents are cyan, orange, violet and lime.
- Late joiners may enter free slots while a round is running.
- When the last player leaves, the room is destroyed and its slot in `MAX_ROOMS` is freed.
- After a round finishes, the room enters ready-flow: players signal readiness with `ready`, and the next round starts when all connected players are ready or after `ROUND_READY_TIMEOUT_TICKS` (900 ticks, 30 s).

Start the server locally with:

```sh
pnpm dev:server
```

## Wire protocol

Protocol version: `NET_PROTOCOL_VERSION = 5`. Input messages carry a `sprint` flag since v2; snapshots carry bomb/explosion `kind`, enemy `hitsTaken`/`trailTiles` since v3; v5 adds reconnect (`reconnectToken` in `hello`/`welcome`, `connected` flags in roster/snapshots) and round-ready flow (`ready` message, ready state in snapshots). Bomb kicking (`bombKick` powerup, sliding bombs) and player body blocking also ship in the v5 ruleset.

JSON is used for the first 1–4 player slice because entity counts are small. Binary packing is deferred until measured traffic requires it.

Client messages:

- `hello` — protocol version, player name, optional room code and optional reconnect token;
- `input` — monotonically increasing sequence number, clamped movement axes, one-shot bomb-placement flag, sprint flag and finite yaw;
- `ping` — client timestamp;
- `ready` — round-ready vote after a finished round;
- `perf-report` — optional client performance telemetry (rolling FPS/frame-time window, draw calls, triangles, heap) logged server-side.

Server messages:

- `welcome` — slot, room code, roster, map identity/version, rules constants, a fresh reconnect token and full current state;
- `reject` — bounded rejection reason;
- `queued` — waiting-queue position when no room can admit the joiner;
- `player-joined` / `player-left` — roster deltas;
- `snapshot` — full dynamic simulation state plus events accumulated since the previous snapshot;
- `pong` — client/server timestamps.

All incoming messages are strictly parsed by `packages/net-protocol/src/validation.ts`. The server enforces layered hardening: a per-IP sliding-window connection admission limit checked before the websocket upgrade completes (default 12/min, `MAX_CONNECTIONS_PER_IP_PER_MINUTE`, refusals journaled), a hello-timeout reaping connections that never send `hello` (default 10 s, `HELLO_TIMEOUT_MS`), a 1024-byte WebSocket payload cap and a 120 messages/second per-connection rate limit. Invalid input sequences, non-finite yaw and malformed messages are rejected or ignored according to the protocol contract.

## Input and simulation flow

1. The client samples pointer-lock input and sends an `input` message at the 30 Hz simulation cadence while connected.
2. Bomb placement is one-shot: the room stores it as pending and consumes it on the next authoritative step.
3. The server accepts only monotonically increasing input sequence numbers per player.
4. If no fresh input arrives within 15 ticks, movement input is treated as zero.
5. The authoritative simulation advances at 30 ticks/second.
6. Every third tick, the server broadcasts a snapshot; effective dynamic snapshot rate is 10 Hz.
7. Snapshot player entries include `lastInputSeq`, position, alive/respawn state, spawn protection, loadout, frags, deaths and yaw.
8. Discrete events travel inside the snapshot message: bomb placed, explosions, powerups, player/monster kills, respawns and round finish/reset.

TCP/WebSocket ordering keeps events ordered inside an established connection. Mid-round joiners receive full current state in `welcome`.

Reconnect recovery (since v5): on disconnect the server holds the slot for `RECONNECT_GRACE_TICKS` (1800 ticks, 60 s) with frags/deaths/powerup loadout preserved; the client stores a per-room reconnect token in `localStorage` (rotated at every `welcome`) and replays it in `hello` on rejoin — a matching token with a disconnected slot restores the same slot across all rooms. Expired holds release the slot and the player state is dropped. The chat channel is a separate app-level WebSocket (`/chat`) with its own versioned protocol, scoped general/room channels, history replay and per-connection rate limiting; it does not participate in game reconnect.

## Client synchronization

Implemented behavior:

- remote players and monsters interpolate between the two latest received snapshots;
- bombs, explosions, soft blocks, powerups, score and round state render from authoritative snapshots;
- local movement uses a lightweight client predictor with the shared grid collision helpers;
- server correction is authoritative: large disagreement snaps to the server position, while small disagreement is preserved as a decaying visual offset;
- local bomb placement, death, respawn, frags and round outcome always render from server state.

The predictor does not yet implement a stored-input rollback/replay queue. That is a known latency limitation for internet play and a playtest observation point.

## State ownership

- Server memory is authoritative for live round state.
- `DeathmatchSimulation` is authoritative rules logic and is tested without WebSocket or browser APIs.
- `apps/server` owns transport concerns: membership, validation, input routing and snapshot/event publication.
- `apps/game` owns presentation copies only.

## Internet-hosting boundary

For the current public test deployment and any later production host:

- `HOST=0.0.0.0` and `PORT` remain deployment configuration;
- the browser production default is same-origin `ws(s)://<page-host>/ws`, so public origin/policy decisions are not hard-coded browser constants;
- TLS should normally terminate at the hosting provider or reverse proxy before any non-test deployment;
- operational logs must stay bounded and must never contain secrets;
- stored-input rollback/replay is still future multiplayer-hardening work.

## Performance/traffic starting budget

Current first-slice targets:

- 30 Hz authoritative simulation;
- 10 Hz dynamic snapshot broadcast;
- small JSON payloads with static map data excluded from routine snapshots;
- no per-frame logging;
- no gameplay dependency on framework rendering.

Measure real payload sizes and frame cost before adding binary encoding or interest management. Client perf-reports and round statistics in journald supply the measurement base.

## Security/robustness requirements

- Treat every network message as untrusted input.
- Keep strict type guards in `net-protocol`.
- Bound input rate and message size; disconnect malformed clients.
- Avoid eval-like dynamic behavior.
- Do not expose Baku, asset-authoring scripts or development tooling through the server.
