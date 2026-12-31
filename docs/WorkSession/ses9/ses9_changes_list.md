# Session 9 changes list

Ordered checklist. Statuses reflect the final state at session close.

## Server log / performance check (carried item)

1. [x] Inspected `bmbdm-deathmatch.service` journal, memory, CPU, disk and host load over SSH — service healthy; ~20.8 MB service memory, negligible CPU, no error/warning entries, disk 18% used. Conclusion recorded: server logs cannot measure client FPS; FPS verification is a client-side/manual item.

## Game-core mechanics

2. [x] `broodmass` enemy type in game-core types, ruleset constants (`broodmassSpeedTilesPerSecond` 0.85, `broodmassHitPoints` 3, `slimeTrailLength` 2, `slimeBombMoveTiles` 5, `slimeBombBlastRange` 2) and both simulations.
3. [x] `BombKind` ("plasma" | "slime") on bomb state; slime bombs are ownerless (`ownerSlot: null`) with empty pass-through slots — automatically solid for all players through the existing predictor logic.
4. [x] Crawler slime-trail state: the last two occupied tiles; player overlap kills. Implemented in solo and DeathMatch simulations.
5. [x] Broodmass movement accumulator: drops a slime bomb every 5 tiles of actual movement.
6. [x] Slime explosions reuse normal blast propagation (wall blocking, soft-block destruction, chain reactions); broodmass durability counts per contributing bomb explosion — two simultaneous distinct bombs count as two hits.
7. [x] New game events: `enemy-hit` (non-lethal), `slime-bomb-dropped` in solo; `monster-hit`, `monster-killed`, `slime-bomb-dropped`, `monster-respawned` in DeathMatch.
8. [x] Solo + DeathMatch game-core tests for all new mechanics (composition, trails, drops, multi-hit counting, spawn protection, respawn).

## Maps and randomization

9. [x] Broodmass spawn definitions added to solo service deck and DeathMatch arena; monster compositions updated (DM: 4 broodmass + 4 crawler + 4 shambler).
10. [x] DeathMatch soft-layout randomization with four-fold mirror symmetry: soft-block multiset is redistributed per round on mirrored orbits so all four spawn quadrants stay fair; full-map validator with retry budget gates every candidate.
11. [x] Symmetry-specific tests: orbit mirroring of powerups, layout variance, multiset preservation.

## Protocol v3

12. [x] Wire protocol bumped v2 → v3: snapshot validation for bomb/explosion kind, ownerless slime bombs, enemy `hitsTaken`/`trailTiles` state; validation fixture and tests updated (9/9).
13. [x] Server snapshot mapping updated; workspace injected copies resynced (exFAT/pnpm injected-copy discipline).

## Client rendering / audio / UI

14. [x] Fluorescent green slime bomb and slime explosion visuals; poisonous trail rendering (translucent glowing tile overlay with central blob); broodmass GLB mapping through the creature factory with procedural fallback; hit feedback flash; audio handling for new combat events.
15. [x] HUD fix: bomb counter now excludes slime bombs (they are not player-owned) — regression caught by warp smoke test.
16. [x] Smoke-test capabilities: `?input=keyboard|gamepad|touch` query parameter forces input kind (touch input is always engaged, enabling headless runs); `?warp=N` fast-forwards the solo simulation N ticks before the first frame.

## Verification and deploy

17. [x] Full chain green: `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` — 10 test files / 93 tests.
18. [x] Node soak test: 3000 ticks of live DeathMatch simulation with wandering players — 36 slime bombs dropped, 353 ticks with active slime explosions, 6 non-lethal broodmass hits, 8 monster kills, max observed trail length exactly 2, zero exceptions.
19. [x] Headless warp smoke screenshots: poison trails visibly rendering on floor tiles; player death mechanics confirmed end-to-end in-browser.
20. [x] Deployed via `pnpm deploy`; public health reports `protocolVersion: 3`; WebSocket probe confirmed v3 enemy fields (`hitsTaken`, `trailTiles`) in live snapshots, roster composition 4 broodmass / 4 crawler (+ shamblers), bomb `kind` field present.
21. [x] Documentation updated: context cache, code-map, code-index, session index, ses9 records.

## Post-review fix round (user manual playtest feedback)

22. [x] Root-caused frozen monsters: randomized scatter walled monster spawns into 1-tile hard/soft pockets — added spawn-roamability rejection (≥1 open neighbor, ≥4-tile open region) to both randomizers, with regression property tests across seeds.
23. [x] Root-caused mid-corridor freezes and broodmass self-trap: bombs were solid for enemies — enemies now pass through bombs in both simulations (classic behavior); broodmass no longer freezes inside its own dropped bomb.
24. [x] Broodmass slime immunity: own slime bombs no longer self-damage (suicide-in-three-cycles); plasma explosions still count toward the 3-hit durability. Regression test updated.
25. [x] Slime-bomb readability: larger brighter emissive blob plus distinct green blast preview; stronger trail rendering — the "invisible obstacle" complaint.
26. [x] Redeployed publicly (backup `/opt/bmbdm-prev-20261230-213608`); tests now 100/100.

## Post-review fix round 2 (user re-test after fix round 1)

27. [x] Root-caused persistent invisible obstacles AND the non-functional green exit to one shared defect: the solo renderer was constructed with the static base map while the simulation ran the randomized layout — visuals and collision described different mazes; the exit visual rendered at the static tile instead of the randomized one. Fixed at the renderer contract level: soft-block meshes are created/removed purely from `state.softBlocks`, the exit visual follows `state.exit.tile` — correct in both solo and DeathMatch regardless of which layout the renderer was constructed with.
28. [x] Enlarged the solo service deck to 26×22 (4x tiles) per user spec: composition 4 shambler + 3 crawler + 1 broodmass, 6 hidden powerups (2 per type), classic lattice hard skeleton with the (2,2) escape notch, 96 soft blocks in the static multiset.
29. [x] Solo timer 240s → 420s for the larger deck; DeathMatch pinned to 240s explicitly.
30. [x] Verified: randomizer 5/5 valid distinct layouts, soak — zero frozen among 8 monsters, drops flowing, timer correct; warp smoke — big map renders, monsters visibly roaming, HUD shows 8 hostiles and the 7-minute timer; full chain green (100/100 tests); redeployed with backup `/opt/bmbdm-prev-20261230-232933`.

## Post-review fix round 3 (organic slime + blast punishment mechanics)

35. [x] Organic slime trail rendering: replaced the flat glowing squares-plus-hemisphere with procedurally generated organic geometry — noise-edged domed puddles (3-harmonic radius modulation seeded deterministically per tile), satellite droplets, connective smears bridging adjacent trail tiles, all merged into ONE geometry per crawler (2 draw calls per trail). Two-layer materials: wet-specular standard-material body + additive vertex-color glow; slow breathing pulse on both. Builder: apps/game/src/render/slime-trail-mesh.ts.
36. [x] Slime explosion restraint per user spec: slime blasts no longer damage ANY monster type (previously only broodmass was immune) and no longer destroy soft blocks in either simulation. They still kill players and still chain-detonate other bombs.
37. [x] Powerup destruction punishment: any blast covering a REVEALED powerup destroys it and spawns three shamblers at the spot (both bomb kinds, both simulations). A powerup always survives the blast that reveals it — classic Bomberman ordering, guarded by a revealed-before-chain snapshot.
38. [x] Exit blast punishment (solo only): any explosion covering an already-revealed exit tile spawns two shamblers plus one crawler near the exit. The revealing blast itself is exempt per user refinement — punishment starts with the next bomb; the exit is indestructible and every repeat blast re-punishes.
39. [x] Punishment spawns materialize immune to currently-burning explosions (hitExplosionIds pre-seeded) so the blast that spawned them cannot instantly incinerate them; spawn positions snap to the nearest soft-block-free tile (radius scan up to 3) so punishers never freeze inside intact blocks — covers the slime-on-hidden-exit case where the covering block survives.
40. [x] New solo events powerup-destroyed / punishers-spawned (local-only; DeathMatch adds no event types, so wire protocol v3 is unchanged). Audio cues not yet wired — deferral noted.
41. [x] Tests: 15 new blast-effects solo tests plus 5 new DeathMatch tests; inverted the stale slime-kills-monsters contract test; repaired the exit-objective test for the punishment era. Full chain green: 121 tests total, lint/typecheck/build clean. Deployed, backup /opt/bmbdm-prev-20261231-002942.

## Post-review fix round 4 (DeathMatch composition + chat)

62. [x] DeathMatch monster composition 4/4/4 → 4 shamblers + 4 crawlers + **1 broodmass** (user feedback: multiple broodmasses unsurvivable); the lone broodmass bypasses four-fold mirrored placement in the randomizer (symmetric placement requires counts divisible by 4) — dedicated single-monster placement path, mirror-symmetry expectations updated in tests.
63. [x] Lobby/arena chat: new `packages/net-protocol/src/chat.ts` wire contract (independent `CHAT_PROTOCOL_VERSION` 1, scopes `general`/`room`, sanitizers, strict validation); `ChatService` on the server (`/chat` endpoint, per-scope 50-message history, 5-per-4s rate limit, malformed-payload disconnect); central HTTP `upgrade` dispatcher in server entry replacing per-server `path` attachment (two `ws` servers with `server`+`path` on one HTTP server abort non-matching upgrades with 400).
64. [x] Client chat: `ChatSocket` (hello/subscribe lifecycle, backoff reconnect, scope switching) + `ChatPanel` floating overlay (collapsed by default, LOBBY/ARENA label, unread badge, status dot); app-level wiring keeps general scope in menu+solo and switches to room scope on DeathMatch entry; T/Enter hotkey focuses input; input focus releases pointer lock; keyboard input suppressed while typing (target check in pointer-lock keydown; keyup intentionally unsuppressed so held keys never stick).
65. [x] Verification: 7 server chat tests (scope isolation, history, rate limit, sanitization, malformed disconnect); CDP-driven browser smoke end-to-end — menu expand/connect/round-trip, solo panel survival + hotkey focus, DeathMatch ARENA scope + room isolation; live probe against public server echoing through `ws://38.180.106.158/chat`; full chain 133/133 tests, lint/typecheck/build clean; deployed with backup `/opt/bmbdm-prev-20261231-123147`.

## Post-review fix round 5 (multi-room scaling: matchmaking + queue)

66. [x] Wire protocol v4: `hello.room` optional room code, `welcome.room` assigned code, new `queued` position message; v3 clients rejected cleanly with protocol-mismatch.
67. [x] `RoomManager` server module: on-demand room lifecycle, hybrid matchmaking (auto-fill fullest non-full auto room, or create-or-join coded room by shareable alphanumeric code), coded rooms never auto-filled, capacity cap `MAX_ROOMS` env (default 12 = 48 players), FIFO waiting queue with position updates and ordered admission on freed slots, empty-room destruction.
68. [x] Server entry refactor for multi-room: per-room socket groups and event buffers, central admission path, health endpoint exposes rooms/players/queued counts; 30s ping heartbeat terminates zombie sockets so dead connections cannot hold room slots or queue positions.
69. [x] Critical in-flight fix: queued players were kicked by `still-queued` rejection because the client keeps sending input/ping while waiting — non-hello messages from queued connections are now ignored, covered by an e2e regression.
70. [x] Chat protocol v2: arena channels keyed per game room (`subscribe` carries the code from `welcome.room`); room channels isolated server-side with per-channel history; coded-channel eviction cap.
71. [x] Client: optional ROOM CODE menu input, queue overlay (SERVER FULL · IN QUEUE · POSITION N), HUD objective line shows `· ROOM XXXX`, chat panel label carries the room code, chat socket room-aware resubscription.
72. [x] Verification: 13 RoomManager unit tests + per-room chat isolation test; e2e harness (6 clients vs MAX_ROOMS=1: queueing, admission order, position updates, v3 rejection, heartbeat regression) 10/10; CDP browser smoke — queue overlay visible in a real browser, admission after a bot leaves, HUD room code; full chain green.

## Post-review fix round 6 (capacity cap + server hardening)

73. [x] Server operational logging to journald: room create/destroy, join/leave with occupancy and totals, queue entry/admission/leave-while-waiting — the queue lines are the capacity-overflow signal. Client names control-character-sanitized in logs.
74. [x] `MAX_ROOMS=6` (24 concurrent players) per user decision; canonical systemd unit moved into the repo (`scripts/bmbdm-deathmatch.service`) and synced on every deploy with daemon-reload.
75. [x] Verified pre-existing hardening: the service already ran as dedicated nologin user `bmbdm` under a capability-bounded, ProtectSystem=strict unit.
76. [x] SSH hardened: ed25519 deploy keypair generated, public key installed, then `PasswordAuthentication no` + `PermitRootLogin prohibit-password` via sshd drop-in with verified rollback gating — fresh key connection proven before password auth was confirmed dead.
77. [x] ufw firewall enabled: default-deny incoming, only 22/tcp + 80/tcp; SSH connectivity verified through the firewall. fail2ban deliberately skipped (nothing left to protect once password auth is off). unattended-upgrades was already active.
78. [x] deploy-upload.py now authenticates by key and syncs the unit file every deploy; verified end-to-end on the live deploy: journal shows room/join/leave lifecycle lines, startup line reports maxRooms=6.

## Known deferrals

42. [ ] Hand-orientation detailed anatomical refinement — user: acceptable for now, postponed.
43. [ ] Real-touch-device validation — postponed by user.
44. [ ] Client FPS measurement — now more important with up to ~120 individually-meshed soft blocks on the enlarged deck in real gameplay — not measured; user reports comfortable play.
45. [ ] Manual playtest verdict on the new monster mechanics — pending user review at time of session close.
