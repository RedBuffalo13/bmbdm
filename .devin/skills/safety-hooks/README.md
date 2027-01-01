# Safety Hooks

Defensive hooks for Claude Code (PreToolUse/PostToolUse). Each file contains a ready-to-use bash script that intercepts dangerous commands **before** execution.

Source: [davepoon/buildwithclaude](https://github.com/davepoon/buildwithclaude) (MIT)

## Hooks

| Hook | Event | Blocks |
|---|---|---|
| `credential-leak-guard` | PreToolUse(Bash) | env scanning for secrets, `.ssh`/`.aws`/`.kube` access, exfiltration via `curl`/`wget` |
| `rm-safety-net` | PreToolUse(Bash) | `rm` on `/`, `~`, `.git`, `.env`; `find -delete` outside safe dirs; `shred` |
| `force-push-guard` | PreToolUse(Bash) | `git push --force` (suggests `--force-with-lease`), `npm install --force`, `docker prune --force` |
| `large-file-guard` | PostToolUse(Write) | warns when files >100KB are written (configurable via `CC_MAX_FILE_SIZE`) |
| `conventional-commits` | PreToolUse(Bash) | non-conventional commit messages (enforces `<type>[scope]: <description>`) |

## Installation (Claude Code)

> **Topology note.** The example below registers each guard separately — one
> process spawn per guard per tool call. Where process startup is expensive
> (node on Windows, slow or scanned filesystems) the serialized sum exceeds
> hook timeouts and guards silently skip. Prefer the merged single-process
> topology — see `merged-runner.md` in this directory; the `scripts/` folder
> ships the ready node implementation.


1. Copy the scripts to `~/.claude/hooks/`:

```bash
mkdir -p ~/.claude/hooks
cp safety-hooks/*.md ~/.claude/hooks/
```

2. Extract the bash scripts from each `.md` file (the script is inside the ```bash block).

3. Add to `.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "Bash", "hooks": [
        { "type": "command", "command": "~/.claude/hooks/credential-leak-guard.sh" },
        { "type": "command", "command": "~/.claude/hooks/rm-safety-net.sh" },
        { "type": "command", "command": "~/.claude/hooks/force-push-guard.sh" },
        { "type": "command", "command": "~/.claude/hooks/conventional-commits.sh" }
      ]}
    ],
    "PostToolUse": [
      { "matcher": "Write", "hooks": [
        { "type": "command", "command": "~/.claude/hooks/large-file-guard.sh" }
      ]}
    ]
  }
}
```

## Requirements

- `jq` (for parsing hook JSON payload)
- `bash` 3.2+ (macOS/Linux) — on Windows use WSL or Git Bash
- `xargs` (for conventional-commits)
