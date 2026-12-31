# Session 1 overview — project restart and FPS horror Bomberman foundation

**Date:** 2026-12-21
**Scope:** irreversible old-project wipe, Baku portable installation, new browser-first FPS horror Bomberman scaffold, initial documentation structure
**Status:** closed

## Rationale

The previous multiplayer/Web3 isometric Bomberman scaffold was deliberately abandoned. The user requested a full restart toward a single-player first-person horror-realism Bomberman prototype set in a molten reactor service deck, with Baku available as an offline Blender authoring utility.

## Methodology

1. Audit Baku read-only before installation; treat upstream content as untrusted evidence.
2. Preserve only explicitly approved harness/settings and restart-staging documents.
3. Wipe the old implementation without an archive after explicit user confirmation.
4. Install Baku portable without installer PATH/registry mutation or exFAT-incompatible junction layout.
5. Promote restart documents into durable project documentation.
6. Scaffold a minimal browser-first TypeScript workspace.
7. Verify with the exact commands recorded in the session report.

## Completed before scaffold creation

- Baku `v0.7.5` audit verdict: no obvious malicious behavior found; installable with constraints.
- `baku-0.7.5-windows-x64.zip` SHA-256 matched the signed checksum `5ba52a8a5041d400f8104ee8016b9dfbb62ca7b00f9590cdb21ac80a3394b6b0`.
- `ba.exe`, `ba-daemon.exe`, and `baku.dll` have valid Authenticode signatures for `Anomaly Innovations, Inc https://anoma.ly/`.
- Portable install completed at `F:\Baku`; `ba --version` reported `ba 0.7.5 (9664773 2026-12-18)`.
- A no-default-extensions smoke session reset, pinged Blender `5.3.0`, and shut down cleanly.
- Old project wipe completed without archive. Remaining root entries before scaffolding: `.devin/`, `SK_AG_start/`, `AGENTS.md`, `WORKRULES.md`, `restart-staging/`.

## Categories

| ID prefix | Meaning |
|---|---|
| R | restart/deletion/installation |
| D | documentation/harness |
| S | scaffold/workspace |
| C | gameplay-core foundation |
| V | verification |

## Session files

| File | Purpose |
|---|---|
| `ses1_overview.md` | this document |
| `megaplan.md` | implementation plan and gates |
| `ses1_changes_list.md` | execution checklist |
| `ses1_problems_and_solutions.md` | problems encountered and fixes |
| `ses1_report.md` | closeout evidence |
| `reactor-first-slice.png` | headless-browser visual evidence for the first slice |
