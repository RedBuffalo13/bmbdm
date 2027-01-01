![Meltdown](docs/screenshots/banner.png)

[![ci](https://github.com/RedBuffalo13/bmbdm/actions/workflows/ci.yml/badge.svg)](https://github.com/RedBuffalo13/bmbdm/actions/workflows/ci.yml)

# BMBDM — First-Person Horror Bomberman

**[Русская версия → README.ru.md](README.ru.md)**

A browser first-person horror take on classic Bomberman: dark reactor corridors, a flashlight,
monsters that hunt you — and bombs as your only argument. Solo campaign plus authoritative
multiplayer DeathMatch for up to 4 players per room, with hybrid matchmaking (auto-fill or
shareable room codes) and a waiting queue beyond server capacity.

## Screenshots

| | |
|---|---|
| ![Menu](docs/screenshots/view_menu.png) | ![Service deck](docs/screenshots/view_deck.png) |
| Main menu — solo or deathmatch, room codes for friends | Deathmatch corridor — service deck atmosphere |
| ![Multiplayer](docs/screenshots/view_multip.png) | ![Monster](docs/screenshots/view_m1.png) |
| Multiplayer encounter — suit, roster, and a monster in the dark | A hunter up close — solo sweep |
| ![Monster](docs/screenshots/view_m2.png) | |
| Monsters respawn and roam the reactor | |

## Play

The test deployment is live at **http://38.180.106.158/** — no install, no account, runs in the browser.

## Features

- **Solo mode** — classic ruleset in first person: soft/hard blocks, hidden powerups, a hidden exit,
  and a roster of monsters with distinct behavior (shamblers, crawlers that leave poisonous slime
  trails, broodmasses that drop slime bombs).
- **DeathMatch** — real-time multiplayer in a symmetric arena; most player-kill frags wins,
  monsters respawn. Rooms of 4, auto-matchmaking or private room codes, queue with live position
  when the server is full.
- **Organic slime rendering** — procedural merged-geometry trails with wet-specular and additive
  glow layers instead of sprite blocks.
- **Chat** — lobby chat in menu/solo, isolated per-room chat in DeathMatch.
- **Keyboard/mouse, gamepad and touch input**, pointer-lock mouse look, sprint.
- Classic blast interactions: powerups are destroyed by repeated bombing and spawn avenger
  monsters; the revealed exit punishes repeat bombing with extra hostiles — but never the
  revealing blast itself.

## Tech stack

- **TypeScript** monorepo (pnpm workspaces), strict mode
- **Three.js** + Vite client (`apps/game`)
- **Node.js + ws** authoritative server (`apps/server`), static file serving included
- **Deterministic gameplay core** (`packages/game-core`) shared by solo simulation and server
- **Versioned wire protocol** (`packages/net-protocol`) — currently v4, clean rejection of stale clients
- Procedural GLB assets authored offline through Blender/Baku pipeline (`tools/`)

## Repository layout

```
apps/game           browser client (Three.js renderer, input, HUD, chat UI)
apps/server         authoritative DeathMatch server, matchmaking, queue, chat service
packages/game-core  deterministic simulation rules shared by client and server
packages/maps       map layouts and the symmetric arena randomizer
packages/net-protocol  versioned wire contracts and validation
tools/              asset pipeline and Baku/Blender authoring scripts
scripts/            deployment pipeline and the canonical hardened systemd unit
docs/               design docs, session records, context cache
.devin/             agent harness: skills, hooks, subagent profiles
```

## Develop

Requires Node.js 24+ and pnpm.

```bash
pnpm install
pnpm build         # build all packages
pnpm test          # 147 unit/integration tests
pnpm lint          # eslint
pnpm typecheck     # strict tsc across the workspace
pnpm dev           # local dev servers (client + game server)
```

The workspace uses pnpm's hoisted linker with injected workspace packages; after building a
workspace package, run `pnpm run sync:workspace` if stale type errors appear.

## Deployment

`pnpm deploy` packages the client+server, uploads over SSH (key auth, pinned host key,
SHA-256 verified), swaps `/opt/bmbdm` with a timestamped backup, syncs the hardened systemd
unit and restarts the service. Server access details live outside the repository.

## Credits

Created by **RedBuffalo13** with [Devin](https://devin.ai)
