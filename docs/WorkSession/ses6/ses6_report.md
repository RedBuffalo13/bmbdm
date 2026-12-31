# Session 6 report — public multiplayer deployment

**Date:** 2026-12-22
**Scope:** deploy the existing browser game and authoritative DeathMatch server to the user-provided Ubuntu server; no gameplay, visual, balance or protocol-rule changes
**Status:** closed

## Result

The game is deployed and publicly reachable at:

```text
http://38.180.106.158/
```

Health endpoint:

```text
http://38.180.106.158/health
```

The same Node process serves the static browser client and the authoritative WebSocket endpoint at `/ws` on port 80. The production menu pre-fills the same-origin WebSocket address, so players do not need to edit the server field.

The deployment is suitable for multiplayer testing, but the current network path is poor: repeated measurements from this workspace showed about 200 ms latency and 20–25% ICMP packet loss in bursts. Browser WebSocket drops were observed even while the server process stayed healthy. This is an infrastructure/hosting-quality limitation, not evidence of a server crash or gameplay simulation failure.

## Done by phase

### D — deployment contract and server probe

1. Opened Session 6 documentation and froze a deployment-only scope.
2. Read the server credential locally without printing or persisting the password in source/docs/logs.
3. Probed the server read-only through Paramiko SSH with host-key checking:
   - Ubuntu 22.04.5 LTS x86_64;
   - root SSH access;
   - systemd available;
   - no pre-existing Node.js, npm, pnpm, nginx, Apache, Caddy or Docker;
   - only SSH initially listening publicly;
   - enough disk/memory for the lightweight deployment.
4. Chose the smallest deployment shape: one Node process serving static files, `/health` and `/ws` on port 80.

### C — deployment-required code changes

1. Added bounded static-file serving in `apps/server/src/static-files.ts`:
   - path traversal, malformed escapes and null bytes rejected;
   - correct MIME types including `model/gltf-binary`;
   - precompressed `.gz` serving when the client accepts gzip;
   - ETag/last-modified validators and 304 revalidation.
2. Integrated optional static serving into `apps/server/src/index.ts` through `STATIC_ROOT` while preserving `/health` and `/ws`.
3. Enabled WebSocket permessage-deflate in the server configuration.
4. Changed the browser production default in `apps/game/src/app/create-game-app.ts` to same-origin `ws(s)://<page-host>/ws`; localhost development behavior remains unchanged.
5. Added `scripts/package-deployment.mjs` and the root `pnpm run package:deploy` script. The packager copies compiled server output, runtime workspace dependencies, `ws`, production public files and gzip siblings into a compact archive.
6. Added server static-file regression tests. No gameplay, rules, balance, scoring, control or asset-generation behavior was changed.

### P — local build/package verification

1. Full project verification passed after the final compression change.
2. Built the production client and server.
3. Assembled final archive:
   - path: `tmp/deploy/bmbdm-deploy.tar.gz`;
   - bytes: **2,761,467**;
   - SHA-256: `b1a59c596dddf65fb36e09006ae0eff5d1077da641134340444657cd71979945`;
   - uncompressed bundle bytes: **6,775,791**;
   - compressed public asset bytes: **1,385,340** across six compressible files.
4. Locally smoked the exact packaged payload:
   - `/health` returned healthy JSON;
   - `/` returned gzip-compressed index at 273 bytes;
   - `/player-suit.glb` returned gzip-compressed GLB at 503,124 bytes instead of 2,063,096 bytes;
   - traversal request returned 404;
   - WebSocket welcome/pong passed;
   - WebSocket permessage-deflate negotiated.

### S — server provisioning and redeploys

1. Installed verified Node.js `v24.24.0` at `/opt/node-v24.24.0-linux-x64` after SHA-256 verification.
2. Uploaded the deployment archive with resumable SFTP retry logic and verified the remote SHA-256 before unpacking.
3. Created unprivileged user/group `bmbdm`.
4. Installed enabled systemd unit `bmbdm-deathmatch.service`:
   - `User=bmbdm`, `Group=bmbdm`;
   - `WorkingDirectory=/opt/bmbdm/server`;
   - `HOST=0.0.0.0`, `PORT=80`, `STATIC_ROOT=/opt/bmbdm/public`;
   - `Restart=always`, `RestartSec=2s`;
   - `AmbientCapabilities=CAP_NET_BIND_SERVICE` so the unprivileged process can bind port 80;
   - systemd hardening including `NoNewPrivileges`, `PrivateTmp`, `ProtectHome`, `ProtectSystem=strict`, kernel/control-group protections and file-descriptor limit.
5. Final application layout:
   - `/opt/bmbdm/public` — production static client and GLBs;
   - `/opt/bmbdm/server` — compiled server and runtime dependencies.
6. Final redeploy used a staging directory and reversible move swap. Existing rollback copies:
   - `/opt/bmbdm-backup-20261222141833`;
   - `/opt/bmbdm-backup-20261222144909`.
7. Remote service inspection after the final swap: unit enabled/active, main PID 433712 at inspection time, Node `v24.24.0`, port 80 listening.

### N/B — public network and browser verification

1. Public `/health` repeatedly returned healthy JSON with `protocolVersion:1`; after test clients disconnected it reported `players:0`.
2. Public `/` returned gzip-compressed index at 273 bytes with ETag and `cache-control: no-cache`.
3. Public `/player-suit.glb` returned gzip-compressed GLB at 503,124 bytes with ETag.
4. Public traversal probe returned 404.
5. Independent public WebSocket probe using the final deployment:
   - connected and received welcome;
   - negotiated permessage-deflate;
   - survived a 22-second probe;
   - received 217 snapshots and 10 pongs;
   - no server-side close occurred.
6. The same probe also showed why the host is not yet a good realtime server: one loss burst produced a 16.4-second arrival gap, after which buffered TCP data recovered. The connection surviving does not mean gameplay was smooth during that gap.
7. Browser public DeathMatch smoke at `http://38.180.106.158/` rendered the arena, HUD, roster, live timer, monsters and ping around 203 ms. The preview later showed `CONNECTION LOST`; the server service remained active. This is consistent with the measured lossy network path.

## Verification commands and outcomes

```sh
pnpm build
```

Exit 0. Browser bundle: **703.15 kB minified / 180.32 kB gzip**. Existing non-blocking chunk-size warning remains.

```sh
pnpm lint
```

Exit 0.

```sh
pnpm typecheck
```

Exit 0.

```sh
pnpm test
```

Exit 0: **8 test files / 53 tests passed**.

```sh
pnpm run assets:check
```

Exit 0 over `assets/generated/runtime`: fileCount 3, totalBytes **4,299,284**, `unsupportedFiles: []`.

```sh
pnpm run package:deploy
```

Exit 0; produced the final archive listed above.

Additional verification performed:

- exact-packaged-payload local HTTP/WebSocket smoke — passed;
- remote SHA-256 comparison — matched local archive hash;
- remote systemd/service/listener inspection — passed;
- public HTTP/gzip/traversal probes — passed;
- public WebSocket compression/snapshot probe — passed with documented loss gaps;
- public browser DeathMatch render smoke — passed initial render/connect, with documented connection-loss caveat;
- documentation Markdown scan — 43 Markdown files scanned, no missing local Markdown links found.

## Operational notes

Useful remote commands, without exposing credentials:

```sh
systemctl status bmbdm-deathmatch.service
systemctl restart bmbdm-deathmatch.service
journalctl -u bmbdm-deathmatch.service -n 100 --no-pager
```

Local rebuild/package commands:

```sh
pnpm build
pnpm run package:deploy
```

Upload/swap is intentionally not automated in the repository because it requires the server credential and the current network needs retry/resume handling.

## Known limitations and honest caveats

1. The server is reachable and the game does connect, but the host/network path is poor for realtime multiplayer: about 200 ms latency plus severe intermittent packet loss.
2. Expect occasional freezes, delayed snapshots or `CONNECTION LOST`, especially during network-loss bursts. A better-region or higher-quality VPS/provider is the correct first fix.
3. There is no TLS/`wss`, domain, CDN or reverse proxy. Use this as a test deployment only.
4. Reconnect recovery is not implemented; a dropped client currently needs a fresh page/rejoin.
5. First asset load can still be slow on a bad connection despite gzip; total runtime asset bytes are much smaller compressed, but loss and latency dominate.
6. Lightweight local prediction remains unchanged; internet-feel evaluation should wait for a better host or be interpreted with the packet-loss caveat.

## Changed/created local files

### Code/package

- `apps/game/src/app/create-game-app.ts` — production same-origin WebSocket default;
- `apps/server/src/index.ts` — static serving integration and WebSocket compression;
- `apps/server/src/static-files.ts` — new static file serving implementation;
- `apps/server/test/static-files.test.ts` — new static serving tests;
- `scripts/package-deployment.mjs` — new deployment packager;
- `package.json` — new `package:deploy` script.

### Live documentation

- `docs/context-cache.md` — current deployment/runtime facts and next starting point;
- `docs/code-map.md` — new/changed file ownership;
- `docs/code-index.md` — new entry points/symbols and validation baseline;
- `docs/technical/architecture.md` — static/deployment architecture and remote layout;
- `docs/technical/multiplayer-architecture.md` — public test deployment boundary;
- `docs/technical/development-plan.md` — deployment status and updated hosting gates.

### Session documentation

- `docs/WorkSession/ses6/ses6_overview.md`;
- `docs/WorkSession/ses6/megaplan.md`;
- `docs/WorkSession/ses6/ses6_changes_list.md`;
- `docs/WorkSession/ses6/ses6_problems_and_solutions.md`;
- `docs/WorkSession/ses6/ses6_report.md`;
- `docs/WorkSession/ses_summary.md`.

## Final user-facing address

```text
http://38.180.106.158/
```
