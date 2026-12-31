# Session 1 changes list

**Legend:** `[ ]` not started · `[~]` in progress · `[x]` done · `[!]` blocked

## P0 — restart safety

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 1 | R-01 | Audit Baku and record install constraints | `restart-staging/` | [x] |
| 2 | R-02 | Install Baku portable and smoke-test local session | `F:\Baku` | [x] |
| 3 | R-03 | Execute approved no-archive old-project wipe | workspace root | [x] |

## P1 — documentation/harness

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 4 | D-01 | Promote restart concept and plans into durable docs | `docs/` | [x] |
| 5 | D-02 | Refresh stale project-specific harness rules | `AGENTS.md`, `WORKRULES.md` | [x] |
| 6 | D-03 | Create live code map/index/context cache | `docs/` | [x] |

## P1 — scaffold

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 7 | S-01 | Create pnpm workspace root configuration | root | [x] |
| 8 | S-02 | Create game-core package shell and tests | `packages/game-core/` | [x] |
| 9 | S-03 | Create first reactor service deck map data and tests | `packages/maps/` | [x] |
| 10 | S-04 | Create Vite/Three browser shell | `apps/game/` | [x] |
| 11 | S-05 | Create asset pipeline and Baku authoring boundaries | `tools/`, `assets/` | [x] |

## P2 — verification/closeout

| # | ID | Description | File/area | Status |
|---|---|---|---|---|
| 12 | V-01 | Install dependencies and run build/lint/typecheck/test | root | [x] |
| 13 | V-02 | Close session docs and summary index | `docs/WorkSession/` | [x] |
