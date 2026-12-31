# Session 7 changes list

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## P0 — deployment contract

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 1 | D-01 | Open Session 7 docs and freeze redeploy-only scope | `docs/WorkSession/ses7/` | [x] |
| 2 | D-02 | Probe fresh server read-only | Ubuntu server | [x] |
| 3 | D-03 | Record final remote layout/service facts | session docs | [x] |

## P1 — artifact verification

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 4 | P-01 | Verify existing local production archive presence/hash | `tmp/deploy/` | [x] |
| 5 | P-02 | Verify current build inputs or rebuild/repackage if stale | workspace | [x] |
| 6 | P-03 | Smoke exact payload locally if repackaged or integrity is uncertain | `tmp/deploy/bmbdm-deploy/` | [x] |

## P1 — fresh server installation

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 7 | S-01 | Install verified Linux Node.js 24 runtime | server `/opt` | [x] |
| 8 | S-02 | Upload deployment archive and verify remote SHA-256 | server `/tmp` | [x] |
| 9 | S-03 | Unpack application under `/opt/bmbdm` after collision checks | server `/opt/bmbdm` | [x] |
| 10 | S-04 | Create service user/systemd unit and start service | server systemd | [x] |

## P2 — public verification/closeout

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 11 | N-01 | Verify remote/public HTTP, GLB and WebSocket endpoints | network | [x] |
| 12 | B-01 | Browser-smoke public DeathMatch | browser | [x] |
| 13 | D-04 | Update live docs/session records and deliver public address | `docs/` | [x] |
