# ses10 — problems and solutions

## 1. CI caught a real typecheck failure on its first run

**Context.** Commit `3efcae3` (protocol v5) was pushed; the brand-new GitHub
Actions CI ran and failed at the Typecheck step.

**Symptom.** `apps/server` typecheck error in `test/room-manager.test.ts`
lines 194/210/214.

**Cause.** Test fixtures called `tryJoin(manager, x, null)` where the parameter
type is `string | undefined`. Reproduced locally in a clean clone
(`pnpm install --frozen-lockfile` sequence) — the failure was real, not
environmental. The fixtures had been committed before the type fix landed.

**Solution.** `null` → `undefined` in the three fixtures; included in commit
`6b9f624`. CI went green and has stayed green (3/3 subsequent runs).

## 2. Bomb-kick contact detection never fired

**Context.** G-01 implementation; unit tests for contact kicking.

**Symptom.** A player walking into a stationary bomb never kicked it — the
kick branch was unreachable despite correct logic.

**Cause.** The movement collision pass stops the player exactly flush against
the bomb's tile boundary — a strict AABB intersection test therefore never
reports overlap. `packages/game-core/src/sim/deathmatch-simulation.ts` (~line 450).

**Solution.** Contact detection uses a small epsilon expansion beyond the
exact boundary. Tests pass: kick fires, bomb slides, rests at first blocked tile.

## 3. Reconnect token invisible to the canonical accident

**Context.** R-05 implemented token persistence in `sessionStorage`.

**Symptom.** Production browser smoke: after killing the tab and rejoining,
`localStorage`/session inspection showed no usable token — a fresh join instead
of reconnect.

**Cause.** `sessionStorage` dies with the tab. The canonical real-world
disconnect (closing the tab, browser crash) could never use the 60s grace
window — only network drops with the page still alive could.

**Solution.** Storage backend switched to `localStorage` (commit `4dbd81d`).
The token is a 32-hex capability scoped to one's own slot with a 60s server-side
validity — no meaningful security delta. Re-verified: token persisted, rotation
confirmed on rejoin.

## 4. CRLF pollution of commits

**Context.** Multiple files edited via Python scripts during the session.

**Symptom.** Commit `4dbd81d` showed 236 insertions + 236 deletions for a
3-word change.

**Cause.** Python text-mode `open(p, 'w')` on Windows translates `\n` → `\r\n`;
the repo is LF-only with `core.autocrlf=false`, so every line of the file
changed. Four files affected (perf-monitor, perf-overlay, deathmatch-socket,
simulation test).

**Solution.** All four converted back to LF (commit `9b9d6ab`); lesson recorded
in `docs/context-cache.md` — binary-mode writes or `newline=''` for repo files.

## 5. Deployed client bundle was stale

**Context.** After the localStorage fix (R-05 amendment) and redeploy, the
production browser still wrote nothing to localStorage.

**Symptom.** Token absent in storage despite correct server `welcome`
(verified by direct WS probe: `reconnectToken` present, 32 chars).

**Cause.** `pnpm deploy` does not build — it packages whatever `apps/game/dist`
holds. The dist bundle (`index-pcVDHd0w.js`, built 16:44) predated the source
edit (18:08). Proven by hash equality between local dist and deployed bundle
plus `sessionStorage` strings still present in the shipped JS.

**Solution.** `pnpm build` then redeploy; new hash `index-0aTJQEWr.js` confirmed
in the browser; reconnect smoke then passed end-to-end. Lesson recorded in
context cache: always build before deploy.

## 6. SSH banner timeout on rapid successive deploys

**Context.** Third deploy within ~40 minutes.

**Symptom.** `paramiko.ssh_exception.SSHException: Error reading SSH protocol
banner` on connect.

**Cause.** Transient — consistent with sshd MaxStartups throttling after
several rapid connections (deploys + journal-tail probe within the hour).

**Solution.** 45s pause, retry — connected and deployed cleanly. No pipeline
change needed at this frequency; if it recurs, add connect-retry to
`deploy-upload.py`.
