---
name: safety-hooks
description: Use when setting up or auditing automated enforcement of safety rules (credential leaks, destructive deletion, force-push, oversized files, commit-message format) — prose can stop being read, a hook cannot.
---

# Safety Hooks

Defensive hook scripts that intercept dangerous commands **before** execution. Prose rules are skippable; hooks are not — use them for invariants that must hold regardless of agent attention.

## Contents

| Hook | Event | Blocks |
|---|---|---|
| `credential-leak-guard` | PreToolUse(Bash) | env scanning for secrets, `.ssh`/`.aws`/`.kube` access, exfiltration via `curl`/`wget` |
| `rm-safety-net` | PreToolUse(Bash) | `rm` on `/`, `~`, `.git`, `.env`; `find -delete` outside safe dirs; `shred` |
| `force-push-guard` | PreToolUse(Bash) | `git push --force` (suggests `--force-with-lease`), `npm install --force` |
| `large-file-guard` | PostToolUse(Write) | warns when files >100KB are written (configurable) |
| `conventional-commits` | PreToolUse(Bash) | non-conventional commit messages |

Each `.md` file in this directory contains the hook script inside a `bash` block, plus its event/matcher metadata in frontmatter. The `scripts/` directory ships the same guards as ready-to-use node modules.

## Activation

Hooks are not active by copying this directory — they must be wired into the agent runtime's hook mechanism.

**Register one merged process per event, not one registration per guard.** Hook runtimes spawn a process per registration; four PreToolUse guards registered separately multiply interpreter startup on every tool call, and where startup is expensive (node on Windows, slow or scanned filesystems) the sum exceeds the hook timeout — and a timed-out guard is a guard that did not run. The merged topology chains all guards inside one process with first-block-wins semantics. `merged-runner.md` in this directory is the reference: it documents the dual-mode module contract and ships the implementation in `scripts/`.

1. Copy `scripts/` into the project's hooks directory (e.g. `.devin/hooks/`). The `scripts/` node implementation is the primary artifact; the bash versions in the `.md` files are the reference documentation of the same checks.
2. Register `pre-exec-all.cjs` once under `PreToolUse` and `large-file-guard.cjs` once under `PostToolUse`, following the config example in `merged-runner.md`. Registering the individual guards separately is acceptable only where process startup is cheap (bash on Linux) — see `merged-runner.md` for the trade-off.
3. Test each guard once with a benign blocked command and a benign allowed command before relying on it: `ls` passes; `rm -rf /`, `git push --force`, `git commit -m "bad message"`, `cat ~/.ssh/id_rsa` all block.

## When to add a hook vs prose

- The rule must hold even when the model forgets, is truncated, or is adversarially steered → **hook**.
- The rule requires judgment (is this refactor warranted? is this description accurate?) → **prose** in `AGENTS.md` or a skill.
- Never encode a hook that blocks normal work without an escape hatch the user controls.
