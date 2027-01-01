---
name: merged-runner
description: Single-process registration topology for the PreToolUse guards — one hook process per tool call instead of one per guard
category: security
event: PreToolUse
matcher: Bash
language: node
version: 1.1.0
---

# merged-runner — one process per tool call, not one per guard

## Why

Hook runtimes spawn one process **per registration**. Four PreToolUse guards
registered separately means four interpreter startups on every single tool
call. Where process startup is expensive — node on Windows being the canonical
case, worsened by antivirus scanning and slow filesystems — the serialized sum
regularly exceeds the hook timeout. A timed-out guard is a guard that did not
run: the protection silently lapses while the command executes anyway.

The fix is topology, not logic: register **one** runner per event that chains
all guards inside a single process. First block wins, exactly as sequential
separate registrations behaved. Measured on a Windows + exFAT workstation:
~110ms merged vs ~660ms for the four separate spawns in the idle case — and
the multiplied case is the one that degrades into timeouts under load.

## Contract for guard modules

Each guard is a dual-mode module:

1. It exports `check(command)` — pure check logic. On violation it prints the
   block reason to stderr and exits the process with code 2; on pass it
   returns. Early-pass exits inside `check` must be `return`, never
   `process.exit(0)` — in the merged process that would kill the remaining
   guards.
2. It still self-executes when invoked standalone (useful for testing and for
   runtimes that prefer separate registration):

```js
if (require.main === module || (require.main === undefined && !process.env.BMBDM_HOOK_NESTED)) {
  const command = getCommand(readHookInput());
  if (!command) process.exit(0);
  check(command);
  process.exit(0);
}
```

The `require.main === undefined` branch covers invocation through
`node -e "require(...)"` — the pattern many hook runtimes use, where the
module is never `main`. The env flag is what keeps the runner's own `require`
of the guards from triggering their standalone path inside the merged
process (the runner sets `BMBDM_HOOK_NESTED=1` before requiring them).

## Installation

The `scripts/` directory of this skill ships the complete node implementation:

- `pre-exec-all.cjs` — the merged runner (reads stdin once, chains all four
  PreToolUse guards)
- `credential-leak-guard.cjs`, `rm-safety-net.cjs`, `force-push-guard.cjs`,
  `conventional-commits.cjs` — dual-mode guards
- `large-file-guard.cjs` — the PostToolUse guard (invoked individually, no
  merge needed)
- `hook-utils.cjs` — shared stdin parsing, shell tokenizer, block helper

Copy `scripts/` into the project's hooks directory (e.g. `.devin/hooks/`) and
register **one** entry per event:

```json
{
  "PreToolUse": [
    {
      "matcher": "exec",
      "hooks": [
        {
          "type": "command",
          "command": "node -e \"require(process.env.DEVIN_PROJECT_DIR + '/.devin/hooks/pre-exec-all.cjs')\"",
          "timeout": 10
        }
      ]
    }
  ],
  "PostToolUse": [
    {
      "matcher": "write",
      "hooks": [
        {
          "type": "command",
          "command": "node -e \"require(process.env.DEVIN_PROJECT_DIR + '/.devin/hooks/large-file-guard.cjs')\"",
          "timeout": 10
        }
      ]
    }
  ]
}
```

Adjust the matcher values (`exec`, `write`) and the `DEVIN_PROJECT_DIR` env
reference to the hook runtime being configured — the topology, not these exact
strings, is the point.

## When separate registration is fine

For bash implementations on Linux, process spawn is a few milliseconds and
four sequential registrations cost little. The merged topology is still
tidier — one timeout budget, one failure line in logs — but it is not
corrective there. Adopt it wherever startup cost is real: node anywhere,
anything on Windows, anything on a slow or scanned filesystem.

## Verification after install

Run one benign and one blocked command per guard before relying on the setup:
`ls` (pass), `rm -rf /` (block), `git push --force` (block),
`git commit -m "bad message"` (block), `cat ~/.ssh/id_rsa` (block). The first
block must be the only output even though later guards would also pass —
first-block-wins is the correct semantics.
