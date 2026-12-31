# Session 7 overview — redeploy after server reset

**Date:** 2026-12-26
**Scope:** restore the existing public browser game and authoritative DeathMatch server onto the user-reset Linux server; no gameplay, visual, balance, protocol or asset changes
**Status:** closed

## Rationale

The user wiped the server and asked to put the game back. Session 6 already produced a verified deployment artifact and a proven single-port architecture. Session 7 is therefore a repeatability/operations session: verify the fresh system, reinstall the runtime, deploy the existing artifact or an identical rebuilt artifact, configure systemd and prove public access again.

## Inputs carried forward

- Public test address is expected to remain `http://38.180.106.158/` if the server kept the same IP.
- Credentials are read locally from `docs/creds/server.cred`; the password must never appear in source, docs, logs, shell output or process arguments.
- Session 6 final archive: `tmp/deploy/bmbdm-deploy.tar.gz`, 2,761,467 bytes, SHA-256 `b1a59c596dddf65fb36e09006ae0eff5d1077da641134340444657cd71979945`.
- Target runtime: Node.js 24.x under `/opt`, application under `/opt/bmbdm`, unprivileged user `bmbdm`, systemd unit `bmbdm-deathmatch.service`.
- The network path was previously high-latency and lossy, so SSH/SFTP operations require bounded retry loops and hash verification.

## Hard constraints

- Do not change gameplay, rendering, assets, scoring, controls or protocol rules.
- Do not print or persist the server password.
- Verify the actual fresh-server state before writing; do not assume the reset completed in any particular way.
- Do not overwrite unrelated remote files. Deployment stays under `/opt/bmbdm`, `/opt/node-*`, `/tmp` deployment archives and one systemd unit.
- Do not perform destructive remote cleanup. If unexpected files appear, stop and report rather than deleting them.
- Public deployment remains lightweight test infrastructure: plain HTTP/`ws`, no domain, TLS or reverse proxy unless separately requested.


## Fresh server probe — 2026-12-26

- SSH authentication succeeds as `root`; new host key after reset is `ssh-ed25519 sha256:DnBM0BxsRCkMUviK2EPobqdENSwtZ05Dbv7VrCtw71w`.
- OS: Ubuntu 22.04.5 LTS, kernel `5.15.0-179-generic`, x86_64; systemd 249.
- Resources: 30 GB root disk with about 24 GB free; 2,967 MB RAM with about 2.5 GB available.
- Missing as expected on the fresh system: Node.js, npm, pnpm, nginx, Apache, Caddy and Docker. `tar`, `curl` and `xz` exist.
- apt Node.js candidate is obsolete v12 and must not be used.
- Public listeners: SSH only; port 80 refuses connections before deployment. ufw is inactive.
- Collision checks: `/opt/bmbdm`, `/etc/systemd/system/bmbdm-deathmatch.service`, `/opt/node-v24.24.0-linux-x64` and user `bmbdm` are absent.
- Initial 10-ping sample had 0% loss at about 199–201 ms; this is better than the Session 6 samples but does not prove stable realtime quality.
- Existing archive verified locally: 2,761,467 bytes, SHA-256 `b1a59c596dddf65fb36e09006ae0eff5d1077da641134340444657cd71979945`. Newest relevant source input is older than the archive, so the Session 6 artifact is not stale and does not need repackaging.

## Methodology

1. Probe the fresh server read-only: OS, resources, package/runtime state, listeners and target path collision checks.
2. Verify whether the existing local archive still matches the current build inputs; rebuild/package if needed.
3. Install a checksummed Linux Node.js runtime.
4. Upload the deployment archive with resumable retry logic and verify SHA-256 remotely.
5. Unpack under `/opt/bmbdm`, create the service user, install the hardened systemd unit and start it.
6. Verify remote loopback and public HTTP/static/WebSocket behavior, then run browser smoke.
7. Update live docs/session records and report the public address honestly, including network quality.

## Categories

| ID prefix | Meaning |
|---|---|
| D | documentation/deployment design |
| P | packaging/local verification |
| S | server provisioning/installation |
| N | network/public endpoint verification |
| B | browser/public gameplay smoke |

## Session files

| File | Purpose |
|---|---|
| `ses7_overview.md` | this document |
| `megaplan.md` | redeploy plan and gates |
| `ses7_changes_list.md` | execution checklist |
| `ses7_problems_and_solutions.md` | problems encountered and fixes, if any |
| `ses7_report.md` | closeout evidence |
