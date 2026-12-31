# Session 7 megaplan — redeploy after server reset

**Date:** 2026-12-26
**Scope:** restore the existing public deployment on the wiped server

## Phase D — deployment contract

- [x] Open Session 7 docs and freeze redeploy-only scope.
- [x] Probe fresh server OS, SSH access, resources, listeners, package/runtime state and target path collisions.
- [x] Record final remote layout/service facts in session docs.

## Phase P — artifact verification

- [x] Verify existing local production archive presence/hash.
- [x] Run project checks/build as needed to confirm the artifact still represents the current workspace.
- [x] Repackage only if the current artifact is missing, stale or failed verification.
- [x] Smoke the exact payload locally if repackaged or if archive integrity is uncertain.

## Phase S — fresh server provisioning

- [x] Install Linux Node.js 24 under `/opt` with SHA-256 verification.
- [x] Upload deployment archive using resumable retry logic and verify remote SHA-256.
- [x] Unpack under `/opt/bmbdm` only after confirming the target is absent or empty.
- [x] Create dedicated `bmbdm` system user if absent.
- [x] Install/enable/start `bmbdm-deathmatch.service` with restart policy and systemd hardening.

## Phase N/B — public verification

- [x] Verify remote loopback `/health`, gzip static response, GLB headers and traversal rejection.
- [x] Verify public `http://<address>/`, `/health`, GLB delivery and WebSocket compression/welcome/snapshot flow.
- [x] Browser-smoke public DeathMatch connection.
- [x] Give the user the final address and concise operational notes.

## Acceptance gates

- Public URL loads the game menu without manual server override.
- DeathMatch connects through the same public host/port using `/ws`.
- Server process is enabled for boot and restart through systemd.
- No password or private credential appears in source, docs, shell output, systemd unit or process arguments.
- Session closeout names exactly which local checks ran and their outcomes.
