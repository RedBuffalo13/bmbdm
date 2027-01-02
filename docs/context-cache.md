# Context cache

**Status:** current working cache v4.0 · 2026-12-30
**Scope:** restarted FPS horror Bomberman project with playable solo mode, authoritative multiplayer DeathMatch, scanned-PBR realism pass on suit/creatures, randomized map population and symmetric arena layouts, monster attack mechanics (slime trails, broodmass slime bombs), keyboard/gamepad/touch input with sprint, powerup pictograms, lobby/arena chat, and a scripted repeatable public deployment

## Current state

The workspace contains two playable browser modes behind the menu at `http://localhost:5173/`:

1. **Solo Service Deck** — the enlarged 26×22 single-player molten reactor level (4x the original 13×11 tile count): 8 monsters (4 shambler + 3 crawler + 1 broodmass), 6 hidden powerups (2 of each type), 420-second timer.
2. **Multiplayer DeathMatch** — a 1–4 player authoritative-server arena mode on a symmetric 26×22 reactor arena.

Implemented multiplayer facts:

- server: Node.js WebSocket, local default `127.0.0.1:2567`, HTTP `/health`, WebSocket `/ws`; in the public deployment the same Node process also serves static client files on port 80;
- protocol version `4` (input messages carry a `sprint` flag since v2; snapshots carry bomb/explosion `kind`, enemy `hitsTaken`/`trailTiles` since v3; v4 adds `hello.room` room-code, `welcome.room` and the `queued` position message); strict message validation; 120 messages/second rate limit; 1024-byte client payload cap;
- chat runs on a separate WebSocket endpoint `/chat` of the same server process with its own `CHAT_PROTOCOL_VERSION` (`2` — independent of the game wire version): scopes `general` (menu + solo lobby) and `room` (DeathMatch arena) are strictly isolated server-side, and since v2 arena channels are keyed per game room (`subscribe` carries the room code from `welcome.room`); per-scope history of the last 50 messages is served on subscribe; per-connection rate limit 5 messages per 4 seconds; names/text sanitized (control characters stripped, whitespace collapsed, 240-char cap); multiple WebSocketServers share the HTTP server through a manual `upgrade` dispatcher in `src/index.ts` — never attach two `ws` servers with the `server`+`path` options to one HTTP server, non-matching upgrades get a 400 abort;
- multi-room since 2026-12-31 (protocol v4): `RoomManager` owns on-demand rooms of capacity four, up to `MAX_ROOMS` (env, default 12 = 48 concurrent players). Hybrid matchmaking: no code → auto-fill the fullest non-full AUTO room or create one; alphanumeric code (2-12 chars, normalized uppercase) → create-or-join that coded room; coded rooms are never auto-filled so friends keep their slots. When everything is full players enter a FIFO queue with position updates; a freed slot admits the first compatible queued player. Empty rooms are destroyed. Room codes are shareable and shown in the HUD objective line and the chat panel label. Game sockets carry a 30-second ping heartbeat — unresponsive sockets are terminated so zombie connections cannot hold slots;
- simulation tick 30 Hz; snapshots every three ticks (10 Hz);
- full respawn until the 240-second timer ends;
- player respawn delay 3 seconds and spawn protection 2 seconds;
- winner is highest player-kill frag count; ties are draws;
- monsters are recurring hazards and respawn after 5 seconds;
- post-round reset occurs after `ROUND_RESET_TICKS` while players remain connected;
- browser client has snapshot interpolation and lightweight local movement prediction/correction smoothing.

Implemented visual/runtime facts:

- suit and creature surfaces use scanned CC0 1024px PBR sets (color/normal/ORM) sourced in Session 8 — brushed metal armor, pressure-suit fabric, rubber joints, organic flesh/membrane/bone/slime; reactor architecture keeps the procedural 512px canvas textures with panel seams, rivets, corrosion, scratches, grime, hatch detail and organic veins/embers;
- creature bodies are continuous voxel-remeshed organic surfaces with tube-curve tentacles/veins (no intersecting-sphere construction); the suit limbs/gloves/boots/pelvis are continuous remeshed organic forms over the unchanged 17-bone rig;
- powerup pickups carry billboarded canvas pictograms floating above the crystal: blue bomb = bomb-capacity, yellow flame = blast-range, green lightning bolt = speed;
- tone mapping exposure is `1.22`; flashlight, hemisphere and ambient fill were tuned for visibility while retaining dark fog/horror lighting;
- static hard blocks render through a single `InstancedMesh` with explicit bounding-sphere computation;
- explosion preview/active blasts use `createPlasmaBlastTexture` plus low-opacity vertical plasma curtains while gameplay blast tiles remain unchanged;
- shambler/crawler enemies use the GLB creature pack when available and procedural creature proxies as fallback; powerups remain small octahedron markers;
- player suits use a 17-bone single-sided skinned GLB when available and a jointed procedural fallback otherwise;
- cargo blocks, organic blockages and plasma charges use the GLB reactor prop pack when available and procedural blockout meshes as fallback;
- GLB prop/creature instances share template geometry intentionally; meshes are marked `userData.sharedPropGeometry` and ordinary scene disposal skips that geometry. Player-suit GLB instances also share immutable geometry, but clone materials per player for accent/emissive ownership and are marked `userData.sharedSuitGeometry`; fallback suit instances own their geometry/materials.

## Verified environment facts

- Working root: this repository checkout (the absolute path is machine-local and intentionally not recorded).
- Node: `v24.16.0`; pnpm: `11.29.1`.
- The drive is exFAT. Workspace packages are copied into hoisted `node_modules` through `scripts/sync-workspace-packages.mjs`; never hand-edit generated copies.
- Baku portable release is installed externally at `F:/Baku`; invoke `F:/Baku/bin/ba.exe` explicitly.
- Baku version: `ba 0.7.5 (9664773 2026-12-18)`; Blender `5.3.0` confirmed by smoke session.
- Browser preview URL while dev server runs: `http://localhost:5173/`.
- Start game only: `pnpm dev`.
- Start DeathMatch server: `pnpm dev:server`.

## Public deployment facts

- Public test URL: `http://38.180.106.158/`; health endpoint: `http://38.180.106.158/health`; WebSocket path: `/ws` on the same port.
- The production browser menu pre-fills the same-origin WebSocket URL. No manual server override is needed when using the public page.
- Server: Ubuntu 22.04 x86_64; Node.js `v24.24.0` at `/opt/node-v24.24.0-linux-x64`; application at `/opt/bmbdm` with `public/` and `server/`.
- systemd unit: `bmbdm-deathmatch.service`, enabled/active, `Restart=always`, running as unprivileged user/group `bmbdm` with `AmbientCapabilities=CAP_NET_BIND_SERVICE` for port 80.
- Unit environment: `HOST=0.0.0.0`, `PORT=80`, `STATIC_ROOT=/opt/bmbdm/public`; working directory `/opt/bmbdm/server`.
- The server was wiped and re-provisioned on 2026-12-26. Fresh host key: `ssh-ed25519 sha256:DnBM0BxsRCkMUviK2EPobqdENSwtZ05Dbv7VrCtw71w`. This workspace's user-level `known_hosts` may still contain a stale ed25519 entry for the same IP; do not bypass a warning unless the presented fingerprint matches. Redeploy swaps create timestamped `/opt/bmbdm-prev-*` backup directories automatically since 2026-12-27.
- Credentials remain only in `docs/creds/server.cred`; never print or copy the password into source, docs, logs, shell commands or process arguments. SSH access from this workspace works through Paramiko with host-key checking, bounded commands and retry loops.
- Deployment commands: `pnpm deploy` packages AND uploads in one step; `pnpm run package:deploy` only builds the archive; `py scripts/deploy-upload.py` only uploads the existing archive. The upload script reads `docs/creds/server.cred` (never printed), pins the host key fingerprint, uploads with retries, verifies SHA-256 on both sides, keeps a timestamped `/opt/bmbdm-prev-*` backup and restarts the systemd unit. Requires paramiko in the system Python.
- Server hardening 2026-12-31: the game process runs as dedicated user `bmbdm` (uid 998, nologin shell) under a hardened systemd unit (ProtectSystem=strict, capability-bounded to CAP_NET_BIND_SERVICE only, no privileges escalation). SSH is key-only: `PasswordAuthentication no`, `PermitRootLogin prohibit-password` via `/etc/ssh/sshd_config.d/00-bmbdm-hardening.conf` (drop-in must sort before `50-cloud-init.conf` — first occurrence wins in sshd). ufw firewall active: default-deny incoming, only 22/tcp + 80/tcp allowed. unattended-upgrades active. fail2ban deliberately skipped — key-only auth leaves nothing for it to protect.
- SSH deploy authentication uses the ed25519 keypair at `docs/creds/server_ed25519` (never committed; `docs/creds` is gitignored). `scripts/deploy-upload.py` prefers the key when present, falls back to the password in `server.cred` otherwise — the password no longer works over SSH but stays in the file as the provider-console recovery path. Never print or copy either secret into source, docs, logs, shell commands or process arguments.
- The canonical systemd unit lives in the repo at `scripts/bmbdm-deathmatch.service`; every deploy uploads it and applies it with daemon-reload when it differs, so unit changes (env vars, hardening) are repo-controlled. It sets `MAX_ROOMS=6` (24 concurrent players, user-chosen cap); overflow players wait in the FIFO queue.
- Server operational logging goes to journald (`journalctl -u bmbdm-deathmatch.service`): `[room] CODE created/destroyed`, `[join]`/`[leave]` with occupancy and totals, `[queue]` entries/admissions/leave-while-waiting — the queue lines are the capacity-overflow signal for deciding on expansion. Player names are control-character-sanitized before logging.
- Static deployment serving supports precompressed gzip assets plus ETag/304 revalidation. The largest compressed runtime asset is `player-suit.glb` at about 6.25 MB gzip instead of 9.8 MB raw.
- The WebSocket server now offers permessage-deflate; exact-payload local smoke and public probe both negotiated it.
- There is no domain, TLS/`wss`, CDN or reverse proxy. This is a lightweight test deployment, not production hosting.
- The network path from this workspace is still about 200 ms, but Session 7 measurements after the server reset were much better than Session 6: one 20-ping sample had 0% loss at about 200–203 ms, and an 18-second public WebSocket probe delivered snapshots every about 76–123 ms without a server-side close. Session 6 had shown 20–25% loss, so treat stability as improved but not yet proven permanent.

## Controls currently implemented

The menu carries a controls selector (keyboard/gamepad/touch) persisted in `localStorage`; touch is the default when a mobile device is detected. A hint line under the selector spells out the bindings per kind.

| Input | Behavior |
|---|---|
| WASD / left stick / left-half virtual stick | move |
| Mouse / right stick / right-half drag | look |
| Shift / LB or L3 / stick pushed to edge (≥0.92 magnitude) | **sprint — ×1.45 speed multiplier while held** |
| Space or left click / A or RT / BOMB button | place plasma charge |
| R / Start / restart button | restart solo run |
| Esc | release pointer lock; solo simulation pauses while unlocked |

Inspect/interact, minimap, remapping and accessibility settings are not implemented.

## Rules currently implemented — solo

- hard blocks stop movement and blast rays;
- soft cargo/organic blocks block movement and stop the same blast after being destroyed;
- timed bombs with pass-through only until the player leaves the placement tile;
- cardinal blast propagation and immediate chain reactions;
- hidden bomb-capacity, blast-range and speed powerups;
- enemy contact death and enemy blast death;
- crawler enemies leave a poisonous slime trail on their last two occupied tiles; player overlap with a trail tile kills exactly like contact;
- broodmass enemies drop an ownerless slime bomb after every 5 tiles of movement; slime bombs use normal fuse/blast mechanics (soft-block destruction, chain reactions) but render fluorescent green; broodmass durability is 3 explosion hits counted per contributing bomb — simultaneous distinct bombs count as distinct hits; broodmass is immune to slime explosions (its own bombs included), so the three hits must come from plasma explosions;
- enemies of every type pass through bombs freely — bombs are solid only for players; monster movement is never impeded by bombs;
- hidden exit, unlocked after all enemies are dead; entering it wins;
- the revealed exit relocks if timeout pressure enemies appear;
- 420-second solo timer (the deck is 4x larger; DeathMatch rounds stay at 240 seconds by explicit override in `DEATHMATCH_RULESET`), after which two crawler pressure enemies spawn;
- one life plus quick restart.

Classic nuances not yet implemented: bombing an already revealed exit as a penalty event, explosion destruction of revealed powerups, bomb kicking/punching/throwing, multiple lives as a menu loop, and advanced enemy behaviors.

## Rules currently implemented — DeathMatch

- one to four players in corner-assigned slots;
- continuous movement and circular collision; players do not physically block each other;
- same bomb/blast/soft-block/powerup foundation as solo;
- every explosion damages every player, including the owner;
- player-kill frag only when the lethal explosion belongs to another player's bomb;
- self-kills and monster kills award no frag;
- chain reactions credit the owner of the lethal bomb, not the player who started the chain;
- dead players respawn at their assigned spawn with base loadout; frags/deaths persist;
- spawn protection blocks blast and monster-contact death but not movement, bombing or pickup;
- crawler slime trails and broodmass slime bombs follow the same rules as solo; slime bombs are ownerless and award no frags;
- monsters respawn after 5 seconds with trail and hit state reset;
- monsters field 9 hostiles: 4 shamblers + 4 crawlers + **1 broodmass** (reduced from 4 broodmasses on 2026-12-31 — multiple simultaneous slime-bomb droppers made the arena unsurvivable; the lone broodmass is placed by a dedicated non-mirrored placement path in the randomizer since symmetric placement requires counts divisible by 4);
- no hidden exit objective.

## Asset pipeline facts

Runtime GLBs live in `assets/generated/runtime/`. Vite serves only that directory; authoring exports stage first under `tmp/baku-authoring/` and copy into runtime only after geometry QA passes. `pnpm run assets:check` scans only `assets/generated/runtime/`.

Run:

```sh
pnpm run assets:player-suit
pnpm run assets:reactor-props
pnpm run assets:reactor-creatures
```

Current generated assets:

| Asset | Contract | Current export |
|---|---|---|
| `runtime/player-suit.glb` | 17 bones from `HipsBone` through per-side arm/leg chains plus rigid `HelmetAssembly`; materials `SuitAccent`, `SuitVisor`; scanned PBR armor/fabric/rubber/metal sets; single-sided materials | 89,020 triangles, 62,381 vertices, 9,807,412 bytes (≈6.25 MB gzip) |
| `runtime/reactor-props.glb` | roots `CargoCrateA/B`, `OrganicBlockA/B`, `PlasmaCharge`; materials `CargoPaint`, `CargoFrame`, `CargoHazard`, `OrganicFlesh`, `OrganicGlow`, `ChargeBody`, `ChargeGlow` | 11,084 triangles, 17,008 vertices, 901,304 bytes |
| `runtime/reactor-creatures.glb` | roots `CreatureSimple`, `CreatureSlime`, `CreatureBroodmass`; materials include flesh/eye/slime/egg/sucker/vein families; simple maps to `shambler`, slime maps to `crawler`, broodmass maps to `broodmass` (in active gameplay since Session 9) | 111,146 triangles, 5,901,200 bytes (≈4.4 MB gzip) |

Reactor props are joined by material group in the Baku authoring script. GLB inspection: 22 nodes / 17 meshes. Creature templates are also joined by material group; runtime enemy instances share template geometry, use emissive readability tuning and are normalized to 0.82 (`shambler`) / 0.68 (`crawler`) visual scale for corridor fit.

## Important implementation facts

- `packages/game-core` is renderer- and transport-independent and owns rules truth.
- sprint is a first-class input: `PlayerInput.sprint` multiplies current speed by `CLASSIC_RULESET.sprintSpeedMultiplier` (1.45) in both solo and deathmatch simulations; the wire protocol carries it and the client-side local motion predictor applies the same multiplier so sprinting does not rubber-band.
- input abstraction: `apps/game/src/input/input-source.ts` defines `InputSource`/`InputFrame`; `pointer-lock-input.ts` (keyboard/mouse), `gamepad-input.ts` and `touch-input.ts` implement it; `create-input-source.ts` picks by menu selection. Solo and deathmatch modes consume only the abstraction.
- map population randomization lives in `packages/maps/src/randomize.ts`. Solo re-rolls on every start/reset: the soft-block layout itself is re-scattered (`randomizeSoftLayout` preserves the c/o multiset, hard lattice, spawn marker and Manhattan-2 spawn safety zone), the exit hides under a random soft block, powerups/enemies land in new positions; every candidate is validated against the full map validator with up to 40 retries and falls back to the original layout only if the budget is exhausted. Deathmatch re-rolls the full layout server-side every round with four-fold mirror symmetry: the soft-block multiset redistributes over mirrored orbits so all spawn quadrants stay fair, with the same validator+retry gate. Seeds come from `rollPopulationSeed()`; `randomSeed` on the map is replaced so enemy movement also varies.
- stale workspace copies bite repeatedly: after editing `packages/game-core` or `packages/maps`, rebuild the owning package AND run `pnpm run sync:workspace` before typechecking the apps.
- `apps/server` owns membership/input transport; `DeathmatchSimulation` owns authoritative rules.
- `apps/game` DeathMatch prediction/interpolation copies are presentation-only.
- The prediction implementation is lightweight correction smoothing, not full stored-input rollback/replay.
- `ReactorRenderer` is generalized for solo and DeathMatch map shapes; DeathMatch passes `exit: null`.
- Player-suit locomotion is procedural rather than baked: `animatePlayerSuit` poses the shared rig from persistent phase, smoothed movement amount and signed forward/lateral movement. GLB suit instances use one unified skeleton per player after validating identical bone order/inverse-bind matrices. The local player visual suit is offset 0.18 m backward as a presentation-only first-person visibility accommodation; remote suits remain at authoritative visual positions.
- The camera flashlight is created once in the renderer constructor; do not move that creation into per-reset scene building.
- The solo simulation pauses unless pointer lock is held; DeathMatch server simulation continues while the client is unlocked.
- smoke-test query parameters: `?input=keyboard|gamepad|touch` forces input kind (touch input is always engaged, so headless runs actually step the simulation) and `?warp=N` fast-forwards the solo simulation N ticks before the first frame — together they make headless gameplay evidence possible.
- map randomizers reject any candidate layout where an enemy/monster spawn has zero open cardinal neighbors or an open-floor region smaller than 4 tiles — monsters boxed into 1-tile pockets at spawn read as frozen statues (solo applies the same check to pressure spawns). This is a pre-validator rejection inside the retry loop.
- enemies pass through bombs in movement collision in both simulations: bombs are solid only for players. Without this, broodmass slime bombs permanently pinned monsters in corridors and a broodmass froze inside its own freshly dropped bomb.
- slime-trail rendering is organic: procedurally generated noise-edged puddle geometry (merged single mesh per crawler) with vertex-color radial falloff, satellite droplets, connective smears between adjacent trail tiles, a wet-specular body layer plus additive glow layer, and a slow breathing pulse; builder lives in `apps/game/src/render/slime-trail-mesh.ts`.
- slime explosions are restrained by design: they kill PLAYERS but never damage monsters (any type), never destroy soft blocks, and never reveal what is underneath. They still destroy revealed powerups.
- powerup destruction punishment: any bomb blast (plasma or slime) covering a REVEALED powerup destroys it and spawns three shamblers at that spot; a powerup always survives the blast that reveals it (classic Bomberman ordering). Applies in both solo and DeathMatch.
- exit blast punishment (solo only): any explosion covering an ALREADY-REVEALED exit tile spawns two shamblers plus one crawler near the exit. The revealing blast itself is exempt (user decision) — the fight starts with the NEXT bomb. The exit itself is indestructible; repeated bombing re-punishes every time.
- punishment spawns are immune to the explosions already burning when they materialize (their hitExplosionIds are pre-seeded) so they are not instantly incinerated by the blast that spawned them.
- slime-bomb readability: larger/brighter emissive blob plus a distinct green blast preview (`slimeBlastPreview` material) so the solid obstacle and its danger zone cannot be mistaken for empty floor.
- CRITICAL renderer invariant: soft-block meshes and the exit visual are driven by authoritative simulation state (`state.softBlocks` / `state.exit.tile`), never by the layout string the renderer was constructed with. Before this fix the solo renderer rendered the STATIC base map while the simulation collided on the RANDOMIZED one — players saw one maze and collided with another (the "invisible obstacles" report), and the green exit visual sat on the wrong tile so victory never triggered. Hard-tile instancing from the constructor map remains valid because randomization never moves hard tiles.
- the solo HUD bomb counter filters slime bombs out of `state.bombs` (they are not player-owned); the DeathMatch HUD counts by `ownerSlot` and is immune by construction.
- Test typechecking is included through package `tsconfig.json`; package emit uses sibling `tsconfig.build.json` files.
- The solo spawn-side hard pillar at `(2,2)` is intentionally absent so the first bomb has a diagonal safe escape lane.
- `vite.config.ts` uses `assets/generated/runtime` as the public asset directory, so `/player-suit.glb`, `/reactor-props.glb` and `/reactor-creatures.glb` resolve in dev and production builds. The same directory is excluded from the Vite watcher because watcher-held GLBs blocked asset replacement on Windows; public serving is unaffected.
- No `.ba-export-*` temporary artifacts are present under `assets/` or `tmp/`; only `tmp/baku-authoring/` staged GLBs are expected between regeneration runs.

## Latest verification snapshot

Session 9 final verification before the 2026-12-30 redeploy (protocol v3, monster attacks, symmetric arena layouts):

- `pnpm build` — exit 0;
- `pnpm lint` — exit 0;
- `pnpm typecheck` — exit 0;
- `pnpm test` — exit 0: **100 tests passed** across the workspace (up from 68 at Session 8 close; includes enemy-bomb pass-through, slime-immunity and spawn-roamability regressions);
- Node soak test — 3000 ticks of live DeathMatch simulation with wandering players: 36 slime bombs dropped, 353 ticks with active slime explosions, 6 non-lethal broodmass hits, 8 monster kills, max observed trail length exactly 2, zero exceptions;
- headless warp smoke (`?mode=solo&input=touch&warp=N`) — poison trails visibly rendered, in-browser kill mechanics confirmed;
- deployment: `pnpm deploy` exit 0 — remote SHA-256 matched, backup `/opt/bmbdm-prev-20261230-203028`, systemd active;
- public verification — `/health` reports `protocolVersion: 3`; WebSocket probe: welcome at protocol 3, live snapshots carry enemy `hitsTaken`/`trailTiles`, roster 4 broodmass + 4 crawler (+ shamblers), bomb `kind` field present;
- server health check over SSH — no journal errors/warnings, ~20.8 MB service memory, negligible CPU, disk 18% used.

Post-review fix round 2 (same evening): root-caused the persistent invisible obstacles to the renderer/simulation map divergence described above — soft-block meshes and exit visual now follow authoritative state in both solo and DeathMatch (the DM client had the same latent mismatch for server-randomized rounds). Solo deck enlarged to 26×22 with 4 shambler + 3 crawler + 1 broodmass, 6 powerups, 420s timer. Redeployed; backup `/opt/bmbdm-prev-20261230-232933`.

Post-review fix round (same day, after the user's manual playtest reported frozen monsters and invisible obstacles): root causes confirmed by Node reproduction — (1) random scatter could wall monster spawns into 1-tile hard/soft pockets producing permanently frozen statues; (2) bombs were solid for enemies, so slime bombs pinned monsters mid-corridor and a broodmass froze inside its own dropped bomb and would self-hit every cycle; (3) slime bombs were too dark/small to read as obstacles. Fixes: spawn-roamability rejection in both randomizers, enemies pass through bombs, broodmass slime immunity, slime-bomb/trail visibility upgrade, HUD bomb-count filter. Redeployed; backup `/opt/bmbdm-prev-20261230-213608`.

Harness fix round (2026-12-31, after repo publication): merged PreToolUse hook topology. The four pre-exec guards each spawned a separate `node -e` process per tool call — on Windows + exFAT + antivirus the serialized startups intermittently exceeded the hook timeout, producing "Hook failed: timed out" lines and silently skipped protection. Fix: all four guards are now dual-mode modules (exported `check(command)` + standalone self-execution for `node -e` invocation: `require.main === undefined` branch gated by `BMBDM_HOOK_NESTED`), chained by the new single-process `.devin/hooks/pre-exec-all.cjs` runner; `hooks.v1.json` registers one entry per event with timeout 10. Measured: ~110ms merged vs ~660ms separate-sum idle. Verified 14/14 runner matrix + 6/6 standalone matrix; the live runtime validated itself mid-session by blocking a dangerous test matrix inline. The safety-hooks skill now ships the node implementation in `scripts/` plus `merged-runner.md` (topology rationale + dual-mode contract); synced across `.devin/skills/safety-hooks/`, the local `SK_AG_start/` mirror, and the source kit at `D:/ds/SK_AG_start/`. Note: guard regexes scan the exec command TEXT — test matrices containing dangerous-looking literals must live in files, not inline commands.

Megaplan implementation round (2027-01-01, protocol v5 + gameplay): two hard lessons. (1) Python text-mode file writes on Windows translate newline to CRLF — with core.autocrlf=false and an LF repo this rewrites every line of the file, polluting commits with whole-file noise (hit 4 files incl. deathmatch-socket.ts). Always write in binary mode or pass newline='' when editing repo files with Python. (2) pnpm deploy does NOT build — it packages whatever apps/game/dist holds; deploying after a source-only edit silently ships a stale bundle (hit exactly this: localStorage reconnect fix deployed as a 1.5h-old bundle, diagnosed via bundle hash equality + sessionStorage strings still present in dist). Always pnpm build before pnpm deploy, or treat deploy as packaging-only.

Megaplan implementation round 2 (2027-01-01, M4+M6): three durable lessons. (1) Automated FPS measurement is impossible on this machine — every harness (Electron preview shell, spawned Chrome/Edge even forced-foreground in --app mode) throttles rAF, proven by control measurements of an empty rAF loop in the same environment (39.7fps cap in Electron, ~10fps in spawned browsers); always run an empty-rAF control before trusting any browser FPS number. Hardware-independent load facts remain measurable: solo mode ~300-400 draw calls, ~500-560k triangles, heap 15-22MB on RTX 2060. (2) ERR_BLOCKED_BY_CLIENT on plain-HTTP prod was already documented (see point 7 below) — rediscovered the hard way with fresh-profile Chrome; the Electron browser shell reaches prod fine. (3) The visual-harness pattern works: props-visual-test.html drives the real ReactorRenderer with a hand-built state, headless Chrome screenshots + programmatic pixel scans give state-level render evidence without gameplay automation. CRLF trap recurred in tools/baku-authoring/scripts/reactor-props.js — it is legitimately CRLF in the repo (76 files are); patches must detect and preserve existing line endings, no wholesale normalization.

Documentation repair round (2027-01-02): user-ordered audit found the map/index/protocol documentation debt accumulated since the multi-room/chat era. Fixed: multiplayer-architecture.md v2.0 (was claiming protocol v3, one-room-per-process, reconnect-unimplemented — all materially false), architecture.md v3.0 exclusions, code-map v5.1 (10 unmapped source files added: perf-monitor/perf-overlay/debug-handle, room-manager, chat-service/chat-socket/chat-panel/chat.ts, slime-trail-mesh, render-preview-views — verified 0 unmapped by programmatic re-scan), code-index v5.0 (protocol v5 surface, reconnect/ready/perf symbols, 164-test baseline). Lesson reinforcement: RULE 6 same-iteration map updates were violated across several sessions including ses10 — the audit scan script (walk source dirs, check basenames against the map) is the cheap regression check.

M5 creature animation round (2027-01-02, path A full rigging): pipeline limits discovered, in priority order. (1) `ba.export.glb` (baku native exporter) is a current-frame static exporter — it exports skins but NEVER animations, regardless of action binding; creature export switched to `bpy.ops.export_scene.gltf({export_animations: true, export_force_sampling: true, export_optimize_animation_size: true})` inside the same Psychoscript, with the native export kept as a QA-metrics sidecar (`-qa.glb` in tmp). (2) Blender pose bones default to rotation_mode QUATERNION — assigning rotation_euler silently no-ops and exports constant tracks; set `poseBone.rotation_mode = "XYZ"` before euler keyframing, and validate inside Blender by sampling the pose at two frames before export. (3) Pose bone transforms are bone-local with Y along the bone axis — vertical squash/bob/sink are scale-Y/loc-Y, not Z; world-axis intuition produces sideways pancaking (cost one build cycle). (4) StructRNA invalidation twice: EditBone refs die when leaving edit mode (capture names as strings), and tube mesh objects die in joinMeshesByMaterial — capture bone-name arrays pre-consolidation for post-join clip authoring. (5) Skinned clones need `SkeletonUtils.clone` — plain Object3D.clone keeps skeletons bound to the template, so every instance would pose the shared template. (6) Vertex weights on tube geometry are mechanical: tubeMesh ring i occupies vertices [i*radialSegments,(i+1)*radialSegments) in creation order plus two cap centers — ring-blended chain weights need no weight-painting. (7) NLA-stash per action is the multi-clip export path: author action, keyframe, push to muted NLA track, clear active action; exporter emits each track as a named clip. (8) swiftshader wall-clock distortion: software rendering runs ~2s/frame, so wall-driven clip timing can never be caught mid-animation by frame-targeted capture — verify clip content with a freeze-time pose viewer (creature-pose-test.html uses mixer.setTime), verify state machines with live object probes instead. (9) Write-tool creates CRLF files on Windows — patch scripts must normalize before matching or match with binary-aware reads.

Deploy operational rule (ses12, costly, TWO traps): (1) `pnpm run deploy:upload` fails with paramiko "Error reading SSH protocol banner" under the pnpm wrapper while the identical direct invocation succeeds — mechanism undiagnosed (Windows stdio/socket inheritance). (2) splitting the deploy is itself a trap: `deploy-upload.py` alone uploads the EXISTING archive in tmp/deploy — possibly stale. The correct direct sequence is `node scripts/package-deployment.mjs && py scripts/deploy-upload.py`, and the post-deploy bundle-hash check against local dist is what caught the stale deploy. Never skip the hash comparison.

Skinning lesson (ses12, two-sided): detail parts must be weighted from CREATOR KNOWLEDGE, never positional heuristics — bones of different anatomical systems interpenetrate inside the body volume, so nearest-bone is anatomically blind (eyes grabbed tentacle roots). Suckers weight exactly at creation from the generator's spine parameters; body/head anatomy keeps the BodyBone blanket. Also: animation state machines must derive state from simulation truth (direction zero/nonzero), never from per-frame numeric derivatives — the 30Hz sim vs high-Hz render cadence mismatch flip-flops any threshold.

## Immediate next-session starting point

1. **M7 playtest is the next megaplan step** — `docs/playtest-checklist-m7.md` is ready; the user organizes 2-4 players via room codes. It double-duties as the FPS baseline source: deathmatch clients auto-report perf to journald. After telemetry: M5 gate decision + balance iteration (ruleset constants, monster density).
2. **M5 + soft-block instancing DEPLOYED (2027-01-02, commits 4e03e4d/87434ed)**: skeletal creature animation live on prod with 9 clips, corpse persistence, anti-slide playback rates; soft blocks instanced (52 vs ~360 draw calls in the 48-block harness). CPU cost worst-case 12 creatures ~4.5% of the 144fps budget. CLOSING MEASUREMENT PENDING: user F3 on prod solo for the <=10% M5 acceptance confirmation. Pre-M5 baseline was avg 144 / 1% low ~100 / 7-11ms.
3. Body blocking verdict is a playtest deliverable — the `playerBodyBlocking` ruleset flag is the rollback lever if feel is bad.
4. `pnpm deploy` packages and uploads in one command; always `pnpm build` first.
5. Mobile/touch input still never ran on real hardware; user postponed.
6. Monitor whether the improved 0%-loss network path remains stable.
7. Classic-rules backlog CORRECTED (ses12): exit-bombing penalty and powerup destruction by blasts have been implemented in solo simulation.ts since the initial commit (spawnPunishers, powerup-destroyed events) — earlier versions of this entry were stale. Only advanced enemy behaviors remain, and they are design space needing user direction.
8. Headless Chrome refuses plain-HTTP public URLs locally (`ERR_BLOCKED_BY_CLIENT`); use localhost harness pages or the Electron browser shell for prod verification.
