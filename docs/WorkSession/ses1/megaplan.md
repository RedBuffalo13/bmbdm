# Session 1 megaplan — restart and foundation scaffold

**Date:** 2026-12-21
**Scope:** create the clean browser-first project foundation after the approved wipe

## Phases

### Phase R — restart safety record

- [x] Complete Baku source/release audit record.
- [x] Install Baku portable at `F:\Baku`.
- [x] Verify `ba --version` and a minimal local session.
- [x] Execute the explicitly approved no-archive wipe.

### Phase D — documentation and harness refresh

- [x] Promote restart-staging concept/plan/audit constraints into `docs/`.
- [x] Rewrite stale project-specific harness text in `AGENTS.md` and `WORKRULES.md`.
- [x] Create `docs/code-map.md`, `docs/code-index.md`, and `docs/context-cache.md`.
- [x] Keep `restart-staging/` as the pre-wipe staging snapshot until the new docs are verified.

### Phase S — workspace scaffold

- [x] Create pnpm workspace with `apps/game`, `packages/game-core`, `packages/maps`, `tools/asset-pipeline`, and `tools/baku-authoring`.
- [x] Pin dependency versions and exFAT-compatible workspace settings.
- [x] Create executable Vite/Three.js browser shell with first-person pointer-lock blockout rendering.
- [x] Create deterministic game-core and map-data boundaries.
- [x] Create asset-pipeline CLI shell and asset source/generated directory contracts.

### Phase C — gameplay foundation slice

- [x] Encode the first molten reactor service deck map as data.
- [x] Implement the initial classic-rules simulation slice: grid collision, timed bombs, blast propagation, soft-block destruction, chain reactions, powerups, enemy contact/death, exit state, timer and round outcome.
- [x] Add unit tests proving map validation and foundational rules behavior; keep rendering independent of core logic.
- [x] Do not implement final art, Baku-generated assets, multiplayer, backend, Web3, or exe packaging in this session.

### Phase V — verification and closeout

- [x] Run `pnpm install` if needed, `pnpm build`, `pnpm lint`, `pnpm typecheck`, and `pnpm test`.
- [x] Run targeted docs/reference checks.
- [x] Update context cache, code map, code index, changes list, report, and `ses_summary.md`.

## File plan

| Path | Action |
|---|---|
| `docs/game-design/01-concept.md` | create from staging concept |
| `docs/technical/architecture.md` | create architecture baseline |
| `docs/technical/baku-integration.md` | create Baku constraints |
| `docs/restart/baku-audit-summary.md` | preserve audit evidence |
| `docs/code-map.md` | create live file map |
| `docs/code-index.md` | create live symbol/file index |
| `docs/context-cache.md` | create working context cache |
| `AGENTS.md` | rewrite project-specific stale facts |
| `WORKRULES.md` | adapt working rules to restarted project |
| `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.mjs` | create workspace root |
| `apps/game/**` | create browser shell |
| `packages/game-core/**` | create rules/simulation foundation |
| `packages/maps/**` | create first map data and validation |
| `tools/asset-pipeline/**` | create validation CLI shell |
| `tools/baku-authoring/**` | create authoring workspace contract |
| `assets/source/README.md`, `assets/generated/README.md` | create asset boundary docs |

## Acceptance gates

- The root contains no old implementation, server, Web3, multiplayer or database scaffold.
- Baku remains external at `F:\Baku` and is not a runtime dependency.
- Browser scaffold builds and tests pass.
- Core rules are independent from Three.js/DOM.
- Documentation does not claim unimplemented gameplay or final art.
