# Session 3 overview — realistic reactor models and textures

**Date:** 2026-12-22
**Scope:** visual-only realism pass for reactor environment materials plus the first modular Baku prop pack; gameplay rules, balance, networking and controls are intentionally frozen
**Status:** closed — verification green; ready for user visual review

## Rationale

The user confirmed that the current gameplay is satisfactory and asked to focus on more realistic models and textures. Session 3 therefore improves presentation without changing the approved solo or DeathMatch rules.

## User-confirmed direction

- Gameplay at the current stage is accepted; do not redesign rules, balance, controls or netcode in this session.
- Move the presentation toward horror-realism rather than the current procedural blockout look.
- Baku remains an offline authoring utility for repeatable asset generation, not a runtime dependency.

## First art slice

The highest-value first slice is the reactor world the player continuously sees:

1. higher-fidelity procedural floor/wall/cargo/organic material detail;
2. more cinematic but still readable reactor lighting and tone mapping;
3. a repeatable Baku-generated prop pack containing:
   - destructible cargo container variants;
   - organic blockage variants;
   - plasma charge prop;
4. browser integration with procedural fallback if GLB assets are unavailable.

Player-suit detail, enemy creature meshes, exit hatch detail, wall modules and reactor-channel modules are follow-up slices after this first prop/material pipeline is proven.

## Hard constraints

- No gameplay-rule, balance, collision, scoring, control or networking behavior changes.
- Blast-lane readability and player/enemy silhouette readability must not regress.
- Generated assets must be repeatable through scripts; no hand-edited generated GLB output.
- Shared GLB resources must not create disposal/ownership bugs.
- Frame cost must stay interactive in the browser; any regression must be measured and documented.

## Methodology

1. Keep current gameplay as the regression baseline.
2. Upgrade procedural texture/material response first because it affects both solo and DeathMatch immediately.
3. Author small modular props in Baku with strict triangle/byte budgets and geometry QA.
4. Integrate assets behind a loading/fallback boundary in the renderer.
5. Compare before/after browser screenshots and measure frame cost.
6. Run full project checks and close the session record.

## Categories

| ID prefix | Meaning |
|---|---|
| D | documentation/design |
| T | procedural textures/materials/lighting |
| A | Baku asset pipeline |
| R | runtime renderer integration |
| V | verification/performance |

## Results summary

| Area | Result |
|---|---|
| Procedural reactor materials | upgraded and integrated in both modes |
| Lighting/explosion treatment | tuned; plasma blast texture and vertical curtains integrated without gameplay changes |
| Baku reactor props | repeatable pipeline complete; GLB integrated with procedural fallback |
| Verification | build/lint/typecheck/test/assets-check all green; 7 test files / 50 tests |
| Visual evidence | `reactor-solo-visual.png` plus generated prop preview |
| Known limitation | enemies/powerups/exit/wall modules still use simpler proxy or procedural visuals |

## Session files

| File | Purpose |
|---|---|
| `ses3_overview.md` | this document |
| `megaplan.md` | implementation plan and gates |
| `ses3_changes_list.md` | execution checklist |
| `ses3_problems_and_solutions.md` | problems encountered and fixes |
| `ses3_report.md` | closeout evidence |
