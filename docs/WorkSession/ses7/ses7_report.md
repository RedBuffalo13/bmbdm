# Session 7 report — redeploy after server reset

**Date:** 2026-12-26
**Scope:** restore the existing browser game and authoritative DeathMatch server onto the user-reset Linux server; no gameplay, visual, balance, protocol or asset changes
**Status:** closed

## Result

The game is restored and publicly reachable at:

```text
http://38.180.106.158/
```

Health endpoint:

```text
http://38.180.106.158/health
```

The deployment shape is unchanged: one Node.js process serves the static browser client, `/health` and the authoritative WebSocket endpoint `/ws` on port 80. The production browser client uses the same public origin by default, so players do not need to edit the server field.

No application code, gameplay rules, assets, controls, scoring or protocol behavior were changed in this session. Session 7 was operations/redeployment only.

## Done by phase

### D — deployment contract and fresh-server probe

1. Opened Session 7 documentation and froze a redeploy-only scope.
2. Read the server credential locally without printing or persisting the password in source, documentation, logs, shell output or process arguments.
3. Probed the reset server read-only through Paramiko SSH:
   - Ubuntu 22.04.5 LTS x86_64;
   - kernel `5.15.0-179-generic`;
   - systemd 249;
   - about 30 GB root disk with about 24 GB free;
   - about 2,967 MB RAM;
   - no pre-existing Node.js, npm, pnpm, nginx, Apache, Caddy or Docker;
   - apt only offered obsolete Node.js v12, so it was not used;
   - initially only SSH listened publicly;
   - ufw inactive;
   - no collision at `/opt/bmbdm`, `/opt/node-v24.24.0-linux-x64`, the systemd unit path or user `bmbdm`.
4. Fresh host key recorded by fingerprint only: `ssh-ed25519 sha256:DnBM0BxsRCkMUviK2EPobqdENSwtZ05Dbv7VrCtw71w`.
5. Initial network samples were much better than Session 6: 10/10 and later 20/20 ICMP replies at about 200–203 ms. This is promising, but still only a short measurement window.

### P — deployment artifact verification

The existing Session 6 archive was reused because it was present, hash-verified and not stale:

```text
tmp/deploy/bmbdm-deploy.tar.gz
bytes: 2,761,467
SHA-256: b1a59c596dddf65fb36e09006ae0eff5d1077da641134340444657cd71979945
```

Before deployment, all relevant non-generated source inputs were older than the archive. Repackaging was therefore unnecessary. This preserved the exact artifact whose local checks and payload smoke had already passed in Session 6, and the same workspace passed the full local verification chain again during Session 7 closeout.

### S — fresh server provisioning

1. Downloaded and installed Node.js `v24.24.0` at `/opt/node-v24.24.0-linux-x64`.
2. Verified the Node.js archive SHA-256 before installation:

```text
e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
```

3. Uploaded `bmbdm-deploy.tar.gz` by SFTP and verified that the remote SHA-256 exactly matched the local archive.
4. Unpacked the application under `/opt/bmbdm` only after confirming that the path did not exist on the fresh server.
5. Created the unprivileged system user/group `bmbdm`.
6. Installed, enabled and started `bmbdm-deathmatch.service` with:
   - `User=bmbdm`, `Group=bmbdm`;
   - `WorkingDirectory=/opt/bmbdm/server`;
   - `HOST=0.0.0.0`, `PORT=80`, `STATIC_ROOT=/opt/bmbdm/public`;
   - `Restart=always`, `RestartSec=2s`;
   - `AmbientCapabilities=CAP_NET_BIND_SERVICE` for unprivileged port-80 binding;
   - the same systemd hardening shape used in Session 6.
7. Final service inspection after browser/public checks:
   - unit state: `enabled` / `active` / `running`;
   - main PID at inspection time: `121885`;
   - Node.js version: `v24.24.0`;
   - port 80 listening on `0.0.0.0`;
   - loopback `/health` returned healthy JSON with uptime 1,114 seconds and `players:0` after test clients disconnected.

### N — remote and public endpoint verification

Remote loopback verification passed:

- `/health` returned healthy JSON;
- `/` returned gzip-compressed index at 273 compressed bytes;
- `/player-suit.glb` returned gzip-compressed GLB at 503,124 compressed bytes;
- path traversal probe returned 404.

Public verification from this workspace passed with the same results:

- `/health` healthy JSON;
- gzip index 200 at 273 compressed bytes;
- gzip `player-suit.glb` 200 at 503,124 compressed bytes;
- traversal 404.

The public WebSocket probe passed cleanly:

- connected through `ws://38.180.106.158/ws`;
- permessage-deflate negotiated;
- welcome slot 0 received;
- 18-second observation received 176 snapshots and 8 pongs;
- snapshot arrival gaps were min 76 ms, max 123 ms, average about 99 ms;
- no server-side close occurred.

For comparison, Session 6 saw a 16.4-second snapshot arrival gap on the old network path. Session 7 did not reproduce that failure in the short probe.

### B — browser DeathMatch smoke

Browser smoke at `http://38.180.106.158/?mode=deathmatch&name=Ses7Verify` passed:

- the page title loaded as `Meltdown: Service Deck`;
- the arena, first-person view, monster geometry, HUD, roster, timer and ping readout rendered;
- early HUD evidence: `TIME 3:38`, `HOSTILES 8`, `PING 205ms`;
- screenshot evidence at about `TIME 3:13`, `PING 204ms`;
- after more than two minutes of connection time the HUD still showed an active session at `TIME 1:56`, `PING 210ms`;
- roster contained the test player `Ses7Verify`;
- during the same observation window a second live roster entry appeared: `Runner 92` with score `0 / 1`;
- no `CONNECTION LOST` state appeared during the observation window.

The test tab was then closed. Follow-up `/health` requests returned healthy JSON with `players:0` and continuing uptime, confirming that the service stayed up after test clients disconnected.

## Verification commands and outcomes

Session 7 did not change application code, but the full local verification chain was run again at closeout.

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

Exit 0: **8 test files / 53 tests passed** across game-core, asset-pipeline, maps, net-protocol and server.

```sh
pnpm run assets:check
```

Exit 0 over `assets/generated/runtime`: fileCount 3, totalBytes **4,299,284**, `unsupportedFiles: []`.

Additional verification performed:

- existing archive size/SHA-256 verification — passed;
- source-input freshness check — passed, artifact was not stale;
- remote archive SHA-256 comparison — passed;
- Node.js archive SHA-256 verification — passed;
- fresh host key fingerprint validation — passed after pinning the correct current key;
- systemd/service/listener inspection — passed;
- remote loopback HTTP/gzip/traversal probes — passed;
- public HTTP/gzip/traversal probes — passed;
- public WebSocket compression/snapshot/pong probe — passed;
- public browser DeathMatch smoke — passed for more than two minutes without connection loss;
- documentation consistency/link scan — 47 Markdown files scanned, no missing local Markdown links; active documentation rooted file-reference scan covered 12 files / 147 unique references with no missing files after excluding the known prose phrase `docs/session records`.

## Operational notes

Useful remote commands, without exposing credentials:

```sh
systemctl status bmbdm-deathmatch.service
systemctl restart bmbdm-deathmatch.service
journalctl -u bmbdm-deathmatch.service -n 100 --no-pager
```

The application layout is:

```text
/opt/bmbdm/public   production static client and GLBs
/opt/bmbdm/server   compiled server and runtime dependencies
```

The fresh installation currently has no rollback copies because there was no previous application deployment left on the wiped server. Future redeploy swaps can create timestamped `/opt/bmbdm-backup-*` directories.

### Local known_hosts caveat

During final verification, Paramiko initially rejected the server because this Windows workspace's user-level `known_hosts` still contains a stale ed25519 entry for `38.180.106.158` from a different host key. Independent `ssh-keyscan` output and the correct SHA-256 fingerprint match the key recorded at Session 7 probe time. The stale user-level file was not modified without permission; final remote verification used an in-memory pinned copy of the correct current host key.

If manual SSH from this workspace shows a host-key warning, do not bypass it blindly. Compare the presented fingerprint with:

```text
SHA256:DnBM0BxsRCkMUviK2EPobqdENSwtZ05Dbv7VrCtw71w
```

Only after a match should the stale local entry be replaced.

## Known limitations and honest caveats

1. The deployment is plain HTTP/`ws`; there is still no domain, TLS/`wss`, CDN or production reverse proxy.
2. Latency remains about 200 ms because of the host/network location. Session 7 short measurements showed 0% ICMP loss and stable snapshot spacing, but this does not prove permanent route stability.
3. Session 6 proved that this route can degrade into severe loss bursts. Treat the improved Session 7 measurement as promising evidence, not as a permanent guarantee.
4. Reconnect recovery is still not implemented; if a client does drop, it must refresh/rejoin.
5. The browser bundle still has the known non-blocking size warning because Three.js/GLTFLoader are bundled into the main client chunk.
6. This remains a lightweight test host, not hardened production hosting.

## Changed/created local files

No runtime or gameplay source files were changed in Session 7.

### Live documentation

- `docs/context-cache.md` — fresh redeploy facts, new host key fingerprint, final verification snapshot and updated next starting point;
- `docs/code-map.md` — Session 7 documentation ownership;
- `docs/code-index.md` — Session 7 report indexing;
- `docs/technical/architecture.md` — refreshed post-reset deployment facts;
- `docs/technical/multiplayer-architecture.md` — refreshed network evidence and unchanged reconnect limitation;
- `docs/technical/development-plan.md` — refreshed hosting/stability gate wording.

### Session documentation

- `docs/WorkSession/ses7/ses7_overview.md`;
- `docs/WorkSession/ses7/megaplan.md`;
- `docs/WorkSession/ses7/ses7_changes_list.md`;
- `docs/WorkSession/ses7/ses7_report.md`;
- `docs/WorkSession/ses_summary.md`.

No `ses7_problems_and_solutions.md` was needed: the redeploy completed without an application/deployment defect requiring a separate problem record. The only notable operational caveat was the stale user-level `known_hosts` entry documented above.

## Final user-facing address

```text
http://38.180.106.158/
```
