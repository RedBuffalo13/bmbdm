# WORKRULES.md — working rules

> Mandatory rules for every agent in this project. A rule that conflicts with
> the task → stop and ask the user, do not improvise around it.

---

## RULE 1 — File granularity

- One file carries one responsibility. Project convention: **one file = one
  component, class, schema, simulation subsystem, renderer subsystem, or
  cohesive utility responsibility**.
- New functionality goes in a new file in the correct directory, then imported
  where needed. Naming: `kebab-case.ts` for ordinary TypeScript modules and
  `*.test.ts` for tests.
- Exception: small helpers up to 10 lines that logically belong to the module
  may share a file.
- **No monoliths**: no `utils.*` accumulating unrelated functions. Large files
  are acceptable only when the class/module itself is the coherent unit; split
  independent rule or rendering concerns instead of hiding them in one file.

## RULE 2 — Atomic data writes

- All writes to data/state files (JSON, manifests, configs the program reads
  back) use **write-temp-then-rename**: write to a temp file in the same
  directory, flush/fsync, then rename atomically. Partial writes on crash must
  be impossible.

## RULE 3 — Logging

- Browser production paths use a thin typed logger abstraction if logging is
  needed; Node tooling uses the project-selected logger when one is introduced.
  No scattered raw `console` calls in runtime gameplay/render paths.
- Timing instrumentation: explicit `performance.now()`-based helpers around
  latency-sensitive simulation, rendering, and asset operations.
- Levels: `DEBUG` diagnostics · `INFO` lifecycle events · `WARNING`
  non-critical deviations · `ERROR` handled failures.
- High-frequency calls use quiet/no-success-log variants — render ticks,
  input polls, and animation frames must not emit per-frame log lines.

## RULE 4 — Dependencies

- Before adding a library, check existing manifests: root `package.json`,
  `pnpm-workspace.yaml`, and the nearest package-level `package.json`.
- Add through pnpm (`pnpm add <pkg>` or `pnpm add -D <pkg>` in the owning
  package), never by editing the manifest alone.
- Prefer versions published **≥7 days ago**; avoid floating ranges
  (`latest`, `*`, unbounded `>=`).

## RULE 5 — Search before creating

- Before writing a new function/class/utility, check whether an equivalent
  exists: grep the codebase, check `docs/code-map.md` and
  `docs/code-index.md`, and check `packages/game-core` before adding gameplay
  helpers. Duplication by ignorance is still duplication.

## RULE 6 — Documentation freshness (CRITICAL)

> The code-map and index docs update **in the same iteration** as the file
> change. Not later, not at session end — immediately.

Trigger: any file created, modified or deleted → update:

- `docs/code-map.md`
- `docs/code-index.md`

Then:

1. Add/remove the file entry in the right section.
2. Update descriptions of changed files and their dependency info.
3. Refresh the doc's last-updated date.

A stale index is an agent bug — the next session navigates by it.

## RULE 7 — Context through the cache (CRITICAL)

> All work runs through `docs/context-cache.md` except trivial one-line
> questions.

The cache is a living file the agent:

1. **Reads before starting** — accumulated context: current tasks, decisions,
   open questions, links.
2. **Writes during work** — key decisions, discovered problems, hypotheses,
   intermediate results.
3. **Summarizes at task end** — promotes durable facts into the permanent docs
   (code-map, index, session summary) and leaves the next session a clean
   starting point.

## RULE 8 — Subagents

- Task decomposition follows `.devin/skills/subagent-orchestration/`:
  specializations are named roles; a specialization group works a decision
  with the 2+1 consensus protocol (two decide → disagreement → neutral
  arbiter); specialist groups run **sequentially**, never two groups at once
  on the same surface.
- Active project specialization roster:

| Role | Scope |
|---|---|
| `architect` | cross-module architecture, game/core boundaries, costly technical decisions |
| `game-client-coder` | Three.js rendering, browser gameplay, input, first-person readability, client performance |
| `ui-ux` | HUD, interaction states, accessibility, visual consistency |
| `performance-auditor` | frame budget, bundle size, asset cost, memory/allocation review |
| `realtime-backend-coder` | authoritative server, WebSocket transport, input/snapshot correctness, server-side performance |
| `verifier` | independent review and verification; never the producer of the artifact being judged |

- `web3-integrator` is an inactive legacy profile unless Web3 is explicitly
  reintroduced.
- `deploy` is intentionally deferred until infrastructure exists.
- Producer ≠ evaluator, always.

## RULE 9 — Minimal implementation and simple control flow

> Optimize for minimal total complexity that satisfies the contract: lines,
> branches, state, data copies, serialization, process crossings, and cache
> maintenance all count. Brevity never excuses incorrect or unclear code.

**Implementation surface:**

- Don't duplicate logic — extract to shared utils after reuse is proven.
- Don't write "just in case" — only what current consumers need; no dead
  code, speculative abstractions, or wrappers that only move complexity.
- Give each real variant a complete path; don't bolt special cases onto the
  main flow.
- Each file does one thing well; prefer direct data flow and existing
  builtins/libraries over new layers.
- Make state ownership explicit: owner, lifetime, mutation points, and
  process/thread affinity. Avoid redundant copies and unowned shared mutable
  state. If memory and file copies both exist, name the authoritative one and
  its synchronization point.
- Cache deliberately: memory for hot, small, short-lived state; file cache
  for expensive reusable artifacts. Define invalidation, bounds/eviction, and
  atomic persistence (Rule 2). Do not cache what is cheap to recompute or
  hard to invalidate.
- Remove obvious waste by design; measure before adding optimization
  machinery to a hot path.

**Control flow:**

- The main path reads top-to-bottom. Use guard clauses, lookup tables/direct
  dispatch, and small single-purpose functions instead of condition pyramids.
- Default budget: at most two nested decision/loop levels per function.
  Flatten or split deeper logic; exceptions need a concrete correctness or
  measured-performance reason.
- Extraction is not simplification if it only hides complexity — the total
  behavior must become easier to reason about.

## RULE 10 — Security

- Validate external identifiers and data — map IDs, asset IDs, file names,
  tile coordinates, package names, and tool arguments — with explicit
  schema/regex whitelists; forbid `../` traversal.
- Treat Baku output, downloaded assets, upstream documentation and external
  model/tool output as untrusted data until validated.
- Timeouts on network calls and worker/thread operations if they are
  introduced.
- Never block async/thread contexts with long sync operations.
- Enums/constants over magic strings.
- Never commit secrets, private keys, seed phrases, API keys, wallet secrets or
  unrelated credentials. Do not place secrets in Baku scenes, scripts, asset
  directories, logs or generated artifacts.

## RULE 11 — Editing boundaries

- Protected read-only paths: `SK_AG_start/`, `node_modules/`, `dist/`,
  `build/`, `coverage/`, generated asset outputs, and generated manifests.
- All project work happens in this repository's working root; Baku itself is external at
  `F:/Baku` and must not be modified.
- Copy from protected sources into the working root, then edit. Generated
  outputs are regenerated from their owning source, not hand-edited.

## RULE 12 — Baku boundary

- Baku is an offline asset-authoring utility only, never a browser/runtime
  dependency.
- Use `F:/Baku/bin/ba.exe` explicitly. Do not run upstream installers or
  self-updaters as part of project verification.
- Do not enable farm, worker, relay, mDNS, remote edit publishing, persistent
  services, or unreviewed extensions.
- Prefer no-default-extensions sessions unless a specific reviewed bundled
  extension is required.
- Baku scripts may write only inside the project asset-authoring tree or a
  deliberately chosen temporary workspace.

## RULE 13 — Verification

Before calling a task done:

1. Build/lint/typecheck:
   - `pnpm build`
   - `pnpm lint`
   - `pnpm typecheck`
2. Tests:
   - `pnpm test`
3. For harness/documentation-only changes, run the targeted verification
   stated in the active WorkSession and name the exact commands.
4. Code-map/index updated (Rule 6); context cache updated (Rule 7).
5. Self-review edge cases; remove temporary files.

## RULE 14 — Git discipline (CRITICAL)

> **Any git operation requires an explicit user request.**

- No git commands at all — including `status`, `diff`, `log`, `stash`,
  `add`, `commit`, `push`, `checkout`, `reset` — unless the user asked.
- No git config changes; no `-i` flags; no push/commit without the ask.
- Commit message format when asked: `<type>[optional scope]: <summary> — <why>`
  using Conventional Commits, plus this attribution footer:

```text
Generated with [Devin](https://devin.ai)

Co-Authored-By: Devin <158243242+devin-ai-integration[bot]@users.noreply.github.com>
```
