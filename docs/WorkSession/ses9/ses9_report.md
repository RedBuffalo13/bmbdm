# Session 9 report — monster attacks, symmetric DeathMatch layouts, protocol v3

**Date:** 2026-12-30
**Status:** closed

## What was built

### Slime trail (crawler attack)

Crawler enemies now record the last two tiles they occupied as a poisonous trail. Player overlap with any trail tile kills, exactly like direct monster contact. Trails are per-enemy state (`trailTiles` on enemy state), follow the crawler through both simulations, render as translucent fluorescent green tile overlays with a central slime blob, and are validated in protocol v3 snapshots.

### Broodmass and slime bombs

The broodmass — the largest monster, previously an unused GLB asset — is now a full gameplay entity:

- moves at 0.85 tiles/second (slowest enemy);
- accumulates actual movement distance and drops a **slime bomb** after every 5 tiles;
- slime bombs are ownerless, solid for every player, use normal fuse/blast propagation including soft-block destruction and chain reactions, but render as bright fluorescent green slime (bomb body and explosion);
- broodmass durability is 3 hits counted **per contributing bomb explosion** — two simultaneous explosions from distinct bombs count as two hits in the same tick;
- non-lethal hits emit `enemy-hit`/`monster-hit` events so clients can flash feedback.

### Symmetric DeathMatch layout randomization

The deferred fairness question is resolved: the soft-block multiset is redistributed per round over **four-fold mirror orbits**, so whatever one spawn quadrant gets, all quadrants get. Hard grid, spawn markers and spawn safety zones stay fixed; every candidate layout passes the full map validator with a retry budget before acceptance. Empirical check: 8/8 valid layouts across seeds, all distinct, powerup orbits mirrored.

### Protocol v3

Wire version bumped to 3. Snapshots now carry bomb/explosion `kind`, ownerless slime bombs, enemy `hitsTaken` and `trailTiles`. Server mapping, client validation fixture and tests updated. v2 clients are incompatible by design; client and server deploy as one package.

## Problems found and fixed in-flight

1. **HUD bomb counter regression** — slime bombs counted against the player's bomb capacity display because the HUD used raw `state.bombs.length`. Found by warp smoke screenshot (`BOMBS 0/1` with an idle player). Fixed by filtering to non-slime kinds; DeathMatch HUD was already correct because it counts by `ownerSlot`.
2. **Headless smoke blindness** — pointer-lock keyboard input never engages headless, so the solo fixed-step accumulator never advanced and smoke screenshots were not gameplay evidence. Fixed with `?input=touch` (touch input is always engaged) plus `?warp=N` (fast-forward N ticks before first render). The warp smoke produced real evidence: visible poison trails and a confirmed in-browser player death.
3. **Stale injected workspace copies** (recurring exFAT/pnpm behavior) — typecheck failures after cross-package changes until the owning package was rebuilt and `pnpm run sync:workspace` ran. Already documented discipline; confirmed twice this session.

## Verification evidence

- `pnpm build` — exit 0; `pnpm lint` — exit 0; `pnpm typecheck` — exit 0.
- `pnpm test` — 10 test files / **93 tests** passed (baseline at Session 8 close was 68).
- Node soak test — 3000 ticks (100 s) of live DeathMatch simulation with two wandering input-driven players: 36 slime bombs dropped, 353 ticks with active slime explosions, 6 non-lethal broodmass hits, 8 monster kills, 1 player monster/trail death, max observed trail length exactly 2, zero exceptions.
- Headless warp smoke (`?mode=solo&input=touch&warp=420..700`) — poison trails visibly rendered on floor tiles; end-to-end kill mechanics confirmed; screenshots in `tmp/smoke/warp-run*.png` (ephemeral).
- Deploy: `pnpm deploy` — SHA-256 verified both sides, backup `/opt/bmbdm-prev-20261230-203028`, service active.
- Public verification — `http://38.180.106.158/health` reports `protocolVersion: 3`; WebSocket probe: welcome at protocol 3, live snapshots carry enemy `hitsTaken`/`trailTiles`, roster has 4 broodmass + 4 crawler, bomb `kind` field present.

## Server health check (carried item)

Service journal, memory, CPU and disk inspected over SSH: no errors or warnings, ~20.8 MB service memory, negligible CPU since restart, host load near zero, disk 18% used. Server logs cannot measure client FPS — FPS verification remains a client-side manual item.

## Post-review fix round

The user's manual playtest of the first deploy reported frozen monsters, invisible obstacles and no visible slime trail. Node reproduction confirmed the mechanisms:

1. **Frozen statues** — the randomized scatter could wall a monster spawn into a 1-tile pocket of hard lattice pillars and soft blocks; `direction` stayed `{0,0}` from birth. Fixed by spawn-roamability rejection in both randomizers (≥1 open cardinal neighbor, ≥4-tile open region), verified across seed sweeps — zero frozen enemies after 300 ticks on all tested seeds.
2. **Bomb-pinning** — bombs were solid for enemy movement, so slime bombs pinned monsters mid-corridor and a broodmass froze inside its own freshly dropped bomb, taking a self-hit every cycle (suicide in three cycles). Fixed: enemies pass through bombs in both simulations (classic NES behavior; bombs stay solid for players), and broodmass is immune to slime explosions — the 3-hit durability is plasma-only by design.
3. **Invisible obstacles** — slime bombs were small dark-green blobs reading as floor grunge in darkness. Fixed: larger/brighter emissive bomb body, plus a distinct green blast preview for slime bombs and stronger trail rendering.

Verification after fixes: `pnpm test` 100/100, lint/typecheck/build clean, warp smoke shows bright trails and correct HUD; redeployed with backup `/opt/bmbdm-prev-20261230-213608`.

## Post-review fix round 2

The user's re-test found invisible obstacles persisting, a green exit that did not trigger victory, and a request for a much larger solo deck.

1. **The real root cause of invisible obstacles** (misattributed to slime bombs in round 1): the solo renderer was constructed with the STATIC base map while the simulation ran the RANDOMIZED layout. Players saw one maze and collided with another — every soft block present in collision but absent in the static visual was an invisible obstacle. The same defect put the green exit visual on the static exit tile while the simulation's exit was randomized elsewhere, so stepping on the visual exit never triggered victory. Fixed at the renderer contract level: soft-block meshes are created/removed purely from `state.softBlocks` and the exit visual follows `state.exit.tile` — correct for solo re-rolls and server-randomized DeathMatch rounds alike.
2. **Enlarged solo deck** per user spec: 26×22 (4x the tiles of 13×11), composition 4 shambler + 3 crawler + 1 broodmass, 6 hidden powerups (2 per type), classic lattice skeleton. Solo timer raised 240s → 420s; DeathMatch pinned at 240s.
3. Verified: randomizer 5/5 valid distinct layouts on the big deck, soak — zero frozen among 8 monsters with drops flowing, warp smoke — the enlarged map renders with visibly roaming monsters and correct HUD (8 hostiles, 7-minute timer). Full chain green, 100/100 tests, deployed with backup `/opt/bmbdm-prev-20261230-232933`.

Open follow-up: the enlarged deck carries up to ~120 individually-meshed soft blocks — if FPS drops on real hardware, instanced soft-block rendering is the lever.

## Post-review fix round 3 (organic slime + blast punishments)

1. **Organic slime trail**: the trail was flat glowing squares with a hemisphere — replaced with procedural organic geometry generated per crawler as a single merged mesh: noise-edged domed puddles (deterministic per-tile seeding so shapes are stable across rebuilds), satellite droplets, and connective smears bridging adjacent trail tiles into a continuous snail-trail read. Two-layer materials: a wet-specular body (flashlight catches it) plus an additive vertex-color glow layer with radial falloff; both layers breathe with a slow pulse. Two draw calls per crawler trail.
2. **Slime restraint** (user spec change): slime blasts no longer damage any monster and no longer destroy soft blocks — they are pure player-hazard area denial plus powerup destruction. Chain reactions and player lethality unchanged.
3. **Powerup destruction punishment**: any blast covering a revealed powerup destroys it and spawns three shamblers; the revealing blast never destroys the powerup it reveals (classic ordering). Applies in solo and DeathMatch.
4. **Exit blast punishment** (solo): any blast covering an already-revealed exit tile spawns two shamblers plus one crawler. The user refined the spec after review: the revealing blast itself is exempt — punishment begins with the NEXT bomb, the exit itself is indestructible, and every repeat blast re-punishes. Punishers spawn immune to the explosions already burning (otherwise the spawning blast would incinerate them instantly) and never inside intact soft blocks (nearest-open-tile scan).
5. Wire protocol unchanged (v3) — no new DeathMatch event types; solo gains local-only powerup-destroyed / punishers-spawned events, audio cues deferred.
6. Verification: 15 new solo blast-effect tests, 5 new DeathMatch tests, one contract inversion, one objective-flow repair — 121/121 green across the workspace, lint/typecheck/build clean, deployed with backup /opt/bmbdm-prev-20261231-002942.

## Post-review fix round 4 (composition + chat)

Two user requests closed in one round. DeathMatch now fields 9 hostiles — 4 shamblers, 4 crawlers and a single broodmass — after the user judged multiple broodmasses unsurvivable; the lone broodmass needed a dedicated randomizer placement path because four-fold mirrored placement only handles counts divisible by 4. Second, the game gained persistent chat: lobby scope shared by menu and solo play, isolated arena scope inside DeathMatch. The chat rides its own WebSocket endpoint (`/chat`) and its own protocol version, deliberately independent of the game wire protocol — the versioned game contract stays untouched at v3. The one real defect found in-flight: two `ws` WebSocketServers attached to a single HTTP server by the `server`+`path` shorthand fight over upgrade requests (non-matching paths get a 400 abort), which is why the server now owns a central upgrade dispatcher and both sockets run in `noServer` mode. Verification went end-to-end: seven server tests, a CDP-driven browser smoke covering menu/solo/DeathMatch transitions including scope switching and room isolation, and a live probe echoing through the public endpoint after deployment.

## Post-review fix round 5 (multi-room scaling)

The user asked what happens to player 5 — and to 25 or 50 concurrent players. The honest answer was a `room-full` rejection for everyone past the first four, so the server gained real multi-room architecture. Rooms are created on demand up to `MAX_ROOMS` (default 12, 48 concurrent players); matchmaking is hybrid per the user's choice — automatic fill by default, optional shareable room codes for friends, with coded rooms protected from auto-fill so a random player cannot steal a friend's slot. Beyond capacity, players wait in a FIFO queue with live position updates instead of being rejected. The round produced three non-obvious findings: first, queued players were initially kicked by the server's own strictness (the client keeps streaming input/ping while waiting, and any non-hello message used to be fatal) — caught by the browser smoke, fixed and regression-covered; second, zombie TCP connections can hold room slots for minutes without a heartbeat, so the server now pings every 30 seconds and terminates the unresponsive; third, arena chat had to become per-room, since a single shared arena channel would have mixed unrelated matches. Verified end-to-end: unit tests for matchmaking/queue ordering/coded isolation, a websocket-level e2e harness, and a CDP browser smoke showing the queue overlay, the admission and the HUD room code in a real client.

## Post-review fix round 6 (capacity cap + server hardening)

The user capped concurrency at 24 players (`MAX_ROOMS=6`) until queue-overflow evidence justifies expansion, and asked for real operational logging plus server hardening (dedicated process user, protection from external access). The logging answer before this round was honestly "almost nothing" — the server logged only its startup line. It now writes room lifecycle, join/leave and queue events to journald, with the queue lines as the expansion signal. The hardening reconnaissance produced a surprise: the service already ran as the dedicated nologin user `bmbdm` under a well-hardened unit — the real exposure was elsewhere: SSH open to root+password from the internet, and no firewall at all. Both fixed with lockout-safe sequencing: keypair installed and proven in a fresh connection before password authentication was disabled (with automatic rollback armed), firewall rules for 22+80 installed before enabling and SSH re-verified through it. fail2ban was considered and deliberately skipped: with password authentication dead there is nothing left for it to ban. The systemd unit moved into the repo as the canonical copy and now syncs on every deploy, so capacity and hardening configuration are version-controlled rather than server-local state.

## Deferred / open

- Manual playtest verdict on the new monster mechanics — pending user review.
- Detailed hand anatomy refinement, real touch-device validation, client FPS measurement — user-postponed.
- Trail visual style is deliberately loud (bright translucent green); if the user wants a wetter/subtler look it is a material-only tweak in the renderer.
