# Session 2 problems and solutions

Running diagnostic log for the multiplayer DeathMatch/model session.

## P-01 — respawn-after-round test initially encoded the wrong timing

**Problem.** The first round-end respawn test used a two-tick respawn delay inside a still-running one-second round. The player correctly respawned before the timer ended, so the test failed even though the implementation matched the intended rule.

**Solution.** The test now forces the round timer to expire before the respawn delay can complete, then verifies that no post-round respawn occurs.

## P-02 — shell backticks inside a double-quoted Python one-liner

**Problem.** A documentation status update embedded Markdown backticks inside a double-quoted shell command. Bash interpreted them as command substitution, so the intended replacement strings were corrupted and the edit did not apply.

**Solution.** The checklist was corrected with the exact-edit tool. Session documentation updates should avoid backticks inside shell double quotes or use the edit tool directly.

## P-03 — re-running a Baku script in the same session duplicated the model

**Context.** Early manual Baku experiments executed the suit generator repeatedly against one live session.

**Symptom.** The exported scene contained duplicated objects, inflating object count and making the resulting GLB untrustworthy.

**Cause.** The generator creates objects unconditionally; Baku session state persists across `script.run` calls unless reset.

**Solution.** The owning builder creates a unique session name and always executes `session.reset` before generation at `tools/baku-authoring/build-player-suit.mjs:41-52`. Manual exploratory sessions are not treated as build inputs.

## P-04 — Node process API name was invented during builder implementation

**Context.** The first repeatable builder draft used `spawnFileSync` from `node:child_process`.

**Symptom.** `SyntaxError: The requested module 'node:child_process' does not provide an export named 'spawnFileSync'`.

**Cause.** Node.js exposes `spawnSync`, not `spawnFileSync`.

**Solution.** The builder imports and calls `spawnSync` at `tools/baku-authoring/build-player-suit.mjs:4` and `tools/baku-authoring/build-player-suit.mjs:20`.

## P-05 — browser automation could not acquire pointer lock

**Context.** End-to-end multiplayer verification needed movement input from a real browser page.

**Symptom.** Synthetic click did not acquire pointer lock; direct evaluation failed with `WrongDocumentError: The root document of this element is not valid for pointer lock`.

**Cause.** The embedded automation browser document is not a valid pointer-lock target in this environment. This is an automation limitation, not necessarily a game bug.

**Solution.** Verification used two real browser clients for rendering/HUD plus a temporary WebSocket navigation bot that sent protocol inputs to the authoritative server. The bot crossed the arena, died/respawned and arrived at the target tile; a browser client observed the remote violet suit. The temporary bot script was removed after the smoke check.

## P-06 — lint caught an unused loop binding in the suit generator

**Context.** The leg-generation loop mirrored the arm-generation loop shape.

**Symptom.** `eslint` reported `'side' is assigned a value but never used` in `tools/baku-authoring/scripts/player-suit.js`.

**Cause.** Legs are symmetric around their own pivots, so the side multiplier was unnecessary even though arms use it.

**Solution.** The leg loop now destructures only `[leg, prefix]` at `tools/baku-authoring/scripts/player-suit.js:136-139`.

## P-07 — shared GLB mesh resources conflicted with per-player disposal

**Context.** Final self-review checked what happens when a player leaves DeathMatch or the renderer rebuilds the scene.

**Symptom.** GLB instances initially shared cloned geometry with the loader template, while the renderer disposed geometry per removed player suit. Suit-specific cloned materials were also not disposed. This could cause unnecessary GPU re-uploads for remaining suits and leaked per-instance materials.

**Solution.** GLB instantiation now clones geometry as well as materials for each suit, and `ReactorRenderer` uses a suit-specific disposal path that disposes both geometry and deduplicated materials. The general scene disposal path remains geometry-only because most reactor materials are shared intentionally.
