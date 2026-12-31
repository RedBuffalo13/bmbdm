# Session 1 problems and solutions

**Date:** 2026-12-21
**Scope:** restart, scaffold and first playable browser slice

## P-01 — exFAT workspace package copies became stale

**Context:** pnpm cannot use the normal symlink-heavy workspace layout reliably on this exFAT working drive.

**Symptom:** `packages/maps` compilation initially failed with `TS2307: Cannot find module '@bmbdm/game-core'` even though the source package existed.

**Cause:** pnpm's hoisted/injected workspace mode copied packages into root `node_modules`; the copy existed before `dist/` output and did not update automatically.

**Solution:** keep the hoisted/injected layout, but make `scripts/sync-workspace-packages.mjs` the owning regeneration step and run it inside `pnpm build:libs` after each library build. Package typecheck/build scripts now use this path. Generated copies remain read-only.

## P-02 — first hidden powerup was not under a soft block

**Context:** the first reactor map encoded `bomb-capacity` at `(3,1)`.

**Symptom:** `validateMapDefinition` failed with `powerup bomb-capacity is not hidden under a soft block`.

**Cause:** the coordinate was visually miscounted in the text grid; `(3,1)` is floor.

**Solution:** moved the powerup to `(1,2)`, a real soft cargo tile near spawn. The test suite now prevents regression.

## P-03 — spawn area made the first bomb inescapable

**Context:** the initial layout left only a three-tile row-1 corridor accessible before any soft block was destroyed.

**Symptom:** manual rule review showed that a bomb placed at spawn covered every reachable floor tile: east escape tiles were inside the blast, south was soft, north/west were hull, and `(2,2)` was hard.

**Cause:** the standard even/even hard-pillar pattern was copied too rigidly for a first-person spawn pocket.

**Solution:** opened `(2,2)` as floor, added validator rejection for a spawn with no floor escape outside the initial blast, and added an integration test proving the player can place the first bomb, move east/south into the opened lane, survive, and destroy `(1,2)`.

## P-04 — timeout pressure did not match the documented exit rule

**Context:** the concept says timeout pressure enemies must be destroyed before the round can end in victory.

**Symptom:** once the exit was unlocked, late pressure enemies did not prevent victory because `exit.unlocked` never reverted.

**Cause:** exit state only transitioned from locked to unlocked; no hostile-present relock path existed.

**Solution:** added the `exit-locked` transition when a revealed unlocked exit has living hostiles again, plus a regression test and a low audio cue.

## P-05 — flashlight duplicated on every reset

**Context:** the renderer rebuilds the scene on restart while the camera object persists.

**Symptom:** code review showed each reset added another spotlight/target pair to the persistent camera.

**Cause:** flashlight creation was inside `createLighting`, which runs on every scene rebuild.

**Solution:** create the flashlight once in the constructor and only re-add the persistent camera to each rebuilt scene.

## P-06 — simulation ran before the player entered

**Context:** the browser shell originally advanced the fixed-step loop regardless of pointer lock.

**Symptom:** the timer expired and enemies could kill an idle player while the `Click to enter` prompt was still visible.

**Cause:** input capture state was presentation-only and did not gate simulation time.

**Solution:** the fixed-step accumulator now runs only while the game canvas holds pointer lock; unlocking pauses the round and the HUD says how to resume.

## P-07 — package tests were outside no-emit typechecking

**Context:** package `tsconfig.json` files originally combined emit settings and `src`-only includes.

**Symptom:** `pnpm typecheck` did not strictly validate test files even though tests are part of the rules contract.

**Cause:** one tsconfig was being asked to do two incompatible jobs: emit only `src` and check the whole package.

**Solution:** split package emit into `tsconfig.build.json` and made package `tsconfig.json` a no-emit config including tests.

## P-08 — restart input depended on the paused simulation loop

**Context:** the HUD tells the player to press R after victory or defeat, and pause is controlled by pointer lock.

**Symptom:** final self-review showed R was only sampled inside the fixed-step loop. Because that loop does not run while pointer lock is released, restart did not work in the paused state.

**Cause:** restart was treated as simulation input even though reset is an application-level command.

**Solution:** `PointerLockInput.consumeRestart()` now owns the restart queue independently of simulation sampling, and `createGameApp` consumes it once per rendered frame before the pointer-lock gate. Dead restart fields were removed from the per-tick input frame.
