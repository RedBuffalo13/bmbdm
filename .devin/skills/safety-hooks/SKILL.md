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

Each `.md` file in this directory contains the hook script inside a `bash` block, plus its event/matcher metadata in frontmatter.

## Activation

Hooks are not active by copying this directory — they must be wired into the agent runtime's hook mechanism:

1. Extract the `bash` script from each `.md` into a hooks directory (e.g. `.devin/hooks/` or `~/.claude/hooks/`).
2. Register each script under the event and matcher declared in its frontmatter (see `README.md` in this directory for a concrete `settings.json` example).
3. Test each hook once with a benign blocked command and a benign allowed command before relying on it.

## When to add a hook vs prose

- The rule must hold even when the model forgets, is truncated, or is adversarially steered → **hook**.
- The rule requires judgment (is this refactor warranted? is this description accurate?) → **prose** in `AGENTS.md` or a skill.
- Never encode a hook that blocks normal work without an escape hatch the user controls.
