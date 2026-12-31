# Session 2 overview — multiplayer DeathMatch and player-suit models

**Date:** 2026-12-21
**Scope:** add deployment-ready authoritative multiplayer direction, a four-times-area DeathMatch arena, player respawn/frag rules, respawning monsters, colored player-suit presentation, and the first model/asset pipeline work
**Status:** closed · closeout 2026-12-22

## Rationale

Session 1 proved the single-player first-person Bomberman loop: the user completed the level successfully. The next product step is to restore multiplayer as a 1–4 player DeathMatch with monsters while beginning the player model/asset work that makes other players readable in first person.

## User-confirmed direction

- Mode: **DeathMatch при монстрах**.
- Arena size: **4× the current area**, approximately doubling width and height from 13×11 toward 26×22.
- Player fantasy: **a human in a white suit**, with different colored suit stripes/helmet accents and a dark reflective visor.
- Network target: **internet-hosted authoritative server**.
- Respawn: **full respawn until the timer ends**.
- Winner: decided by **player-kill frags**; monster kills do not count as player frags.
- Monsters are hazards and **respawn** rather than being a one-time objective.

## Working assumptions to be validated in playtest

- Round timer starts at 240 seconds, inherited from the current slice.
- Players respawn after 3 seconds at their assigned spawn point.
- Players receive 2 seconds of spawn protection; visual flashing/brightness should communicate it.
- A frag is awarded only when the lethal explosion belongs to another player's bomb. Self-kills, monster contact kills and monster-caused deaths do not award frags.
- Ties at timer end are draws rather than sudden-death rounds.
- Solo rooms remain useful as training/sandbox rooms even though player-kill frags require opponents.
- Internet hosting is an architecture/deployment requirement, but no public provider, domain, firewall or credentials exist yet. The first verification target is the same server code running locally/LAN.

## Methodology

1. Preserve the working single-player slice as a regression baseline.
2. Specify DeathMatch rules and network/session architecture before implementation.
3. Extend the workspace with an authoritative Node.js WebSocket server and wire-protocol package instead of weakening the deterministic core boundary.
4. Implement the 26×22 arena as validated data.
5. Implement multiplayer simulation and tests before visual networking polish.
6. Add player-suit rendering and color identity; use procedural geometry first so gameplay is not blocked by Baku asset generation.
7. Use Baku only as an offline authoring utility for exportable source assets after the procedural silhouette is proven.
8. Verify with build/lint/typecheck/test plus browser/server smoke checks.

## Categories

| ID prefix | Meaning |
|---|---|
| D | documentation/design |
| C | multiplayer core/map rules |
| N | network protocol/server/client |
| M | player model and suit presentation |
| A | Baku/asset pipeline |
| V | verification |

## Session files

| File | Purpose |
|---|---|
| `ses2_overview.md` | this document |
| `megaplan.md` | implementation plan and gates |
| `ses2_changes_list.md` | execution checklist |
| `ses2_problems_and_solutions.md` | problems encountered and fixes |
| `ses2_report.md` | closeout evidence |
