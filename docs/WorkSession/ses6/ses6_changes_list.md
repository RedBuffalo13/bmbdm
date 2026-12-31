# Session 6 changes list

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## P0 — deployment contract

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 1 | D-01 | Open Session 6 docs and freeze deployment scope | `docs/WorkSession/ses6/` | [x] |
| 2 | D-02 | Probe remote server read-only | Ubuntu server | [x] |
| 3 | D-03 | Freeze minimal same-port deployment shape | session docs | [x] |

## P1 — deployment code/package

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 4 | C-01 | Optional static-file serving in authoritative server | `apps/server/src/index.ts` | [x] |
| 5 | C-02 | Production same-origin WebSocket default | `apps/game/src/app/create-game-app.ts` | [x] |
| 6 | C-03 | Add precompressed gzip serving and ETag/304 validation for deployment static assets | `apps/server/src/static-files.ts` | [x] |
| 7 | C-04 | Enable WebSocket per-message compression for lossy public network mitigation | `apps/server/src/index.ts` | [x] |
| 8 | P-01 | Build and verify local production artifacts | workspace | [x] |
| 9 | P-02 | Assemble compact deployment archive | `tmp/deploy/` | [x] |
| 10 | P-03 | Smoke exact packaged payload locally: static, GLB, gzip, ETag revalidation, traversal rejection, WebSocket welcome and permessage-deflate negotiation | `tmp/deploy/bmbdm-deploy/` | [x] |

## P1 — server installation

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 11 | S-01 | Install verified Linux Node.js 24 runtime | server `/opt` | [x] |
| 12 | S-02 | Upload/unpack deployment archive | server `/opt/bmbdm` | [x] |
| 13 | S-03 | Create service user/systemd unit and start service | server systemd | [x] |
| 14 | S-04 | Redeploy gzip/ETag artifact through staging swap with rollback copy | server `/opt/bmbdm` | [x] |
| 15 | S-05 | Redeploy permessage-deflate artifact through staging swap with rollback copy | server `/opt/bmbdm` | [x] |

## P2 — public verification/closeout

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 16 | N-01 | Verify remote/public HTTP, GLB and WebSocket endpoints on the final gzip/ETag/permessage-deflate deployment | network | [x] |
| 17 | B-01 | Browser-smoke public DeathMatch | browser | [x] |
| 18 | D-04 | Update live docs/session records and deliver public address | `docs/` | [x] |
