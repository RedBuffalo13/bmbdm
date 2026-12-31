# Session 6 overview — public multiplayer deployment

**Date:** 2026-12-22
**Scope:** deploy the existing browser game and authoritative DeathMatch server to the user-provided Linux server; no gameplay, visual, balance or protocol changes except deployment-required serving/URL behavior
**Status:** closed

## Rationale

The user asked to move multiplayer testing from localhost to the provided server and receive a public game address. Session 6 is therefore an operations/deployment session, not a gameplay or art session.

## Confirmed server facts so far

- credentials are stored locally in `docs/creds/server.cred` and must not be copied into source, logs, documentation or process arguments;
- SSH user is `root` on an Ubuntu 22.04 x86_64 server;
- systemd is available and running;
- no Node.js, npm, pnpm, nginx, caddy, Apache or Docker are installed;
- about 23 GB disk and 2.5 GB available memory are free;
- only SSH is currently listening publicly;
- ufw is inactive;
- the network path is high-latency and intermittent, so SSH operations need retries and short bounded commands.

## Working deployment direction

Prefer the smallest production footprint that preserves the current architecture:

1. build locally with the existing green project toolchain;
2. package the compiled server, already-built workspace dependencies, `ws`, and static Vite client output;
3. install a verified Linux Node.js 24 runtime on the server;
4. run one systemd-managed Node process serving static files plus `/health` and `/ws` on port 80;
5. use systemd hardening and an unprivileged service user if port-80 capability handling works reliably.

Port 80 is preferred because the empty server already refuses port 80 quickly, while nonstandard tested ports timed out before any listener existed. This suggests provider-level filtering may make a same-port HTTP/WebSocket deployment more reliable than separate port 2567 exposure.

## Hard constraints

- Do not print or persist the server password.
- Do not alter gameplay rules, simulation, balance, controls, asset generation or scoring.
- Do not weaken local project security controls.
- Do not overwrite unrelated remote files. The server appears empty, but deployment stays under `/opt/bmbdm` plus one systemd unit.
- Do not perform destructive remote cleanup without explicit confirmation.
- Public deployment is intentionally lightweight test infrastructure, not yet a production hardening/compliance program.

## Methodology

1. Probe the server read-only and record facts.
2. Implement the minimal server static-file path and production WebSocket defaulting needed for same-origin deployment.
3. Run local checks and build a deployment archive.
4. Install Node.js with checksum verification.
5. Upload/unpack the archive, create a dedicated service user/systemd unit and start the service.
6. Verify remote local health, public HTTP, static GLB delivery and public WebSocket join/snapshot flow.
7. Browser-smoke the public game and report the final address.

## Categories

| ID prefix | Meaning |
|---|---|
| D | documentation/deployment design |
| C | code/configuration changes required for deployment |
| P | packaging/local verification |
| S | server provisioning/installation |
| N | network/public endpoint verification |
| B | browser/public gameplay smoke |

## Session files

| File | Purpose |
|---|---|
| `ses6_overview.md` | this document |
| `megaplan.md` | deployment plan and gates |
| `ses6_changes_list.md` | execution checklist |
| `ses6_problems_and_solutions.md` | problems encountered and fixes, if any |
| `ses6_report.md` | closeout evidence |
