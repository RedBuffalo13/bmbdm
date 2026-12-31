# Session 6 megaplan — public multiplayer deployment

**Date:** 2026-12-22
**Scope:** deploy current browser game/server to the user-provided Ubuntu server

## Phase D — deployment contract

- [x] Probe server OS, privileges, runtime, firewall, listeners and resource availability.
- [x] Choose a minimal same-port static+WebSocket deployment shape.
- [x] Record final remote layout, service name, port and rollback/operational commands in session docs.

## Phase C — deployment-required code changes

- [x] Add optional static-file serving to `apps/server` without changing WebSocket authoritative behavior.
- [x] Make the browser menu default to same-origin `/ws` when served by the production server while retaining localhost dev-server behavior.
- [x] Add no production secrets or hard-coded credentials to source.
- [x] Enable WebSocket permessage-deflate as a deployment network mitigation.

## Phase P — local build/package verification

- [x] Run targeted tests and full project checks.
- [x] Build the production client and server.
- [x] Assemble a compact deployment archive containing compiled server output, required runtime dependencies and static client files.
- [x] Verify the archive contents and locally smoke the exact server payload where practical.

## Phase S — server provisioning

- [x] Install Linux Node.js 24 under `/opt` with SHA-256 verification.
- [x] Upload/unpack the deployment archive under `/opt/bmbdm`.
- [x] Create dedicated `bmbdm` system user if absent.
- [x] Install/start `bmbdm-deathmatch.service` with restart policy and practical systemd hardening.

## Phase N/B — public verification

- [x] Verify remote loopback `/health` and static response.
- [x] Verify public `http://<address>/` and GLB asset delivery.
- [x] Verify public WebSocket welcome/snapshot flow.
- [x] Browser-smoke public DeathMatch connection.
- [x] Give the user the final address and concise operational notes.

## Acceptance gates

- Public URL loads the game menu without manual server override.
- DeathMatch connects through the same public host/port using `/ws`.
- Server process survives restart/crash through systemd.
- No password or private credential appears in source, docs, shell output, systemd unit or process arguments.
- Local `pnpm build`, `lint`, `typecheck`, `test` and `assets:check` pass before final delivery.
