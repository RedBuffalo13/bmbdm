---
name: work-session
description: Use when starting, running, or closing a work session that should leave a durable project record — producing session docs (overview, plan, changes list, problems & solutions, diagnostics, report) and updating the session index.
---

# Work Session

A work session is a bounded unit of work that leaves a durable, navigable record in
`docs/WorkSession/` (or the project's session-docs root). The record serves three
purposes: the next agent reconstructs context without re-deriving it, the user
audits what happened and why, and plans/checklists keep multi-step work honest.

## Session lifecycle

### 1. Open

- Read the module's context cache (e.g. `docs/{module}-docs/05_context_cache.md`)
  and `WorkSession/ses_summary.md` — determine the next session number `N` and
  absorb prior decisions before planning anything.
- Create `WorkSession/ses<N>/` and write the **overview** doc immediately:
  date, scope, categories, rationale ("why this session exists"), methodology.
- For implementation sessions, write the **plan** (`megaplan.md`) and the
  **changes list** (`ses<N>_changes_list.md`) before touching code — the plan is
  the contract the session is judged against.

### 2. During

- Update the changes list **in the same iteration** an item completes —
  statuses `[ ]` not started / `[~]` in progress / `[x]` done / `[!]` blocked.
  Stale checklists are worse than none: they misreport state.
- Every non-trivial problem encountered gets a `problems_and_solutions` entry
  while it is fresh: **Context → Symptom → Cause → Solution** with `file:line`
  references and minimal before/after code. "Fixed something" without the cause
  is an unrepeatable fix.
- Investigation-heavy work goes in a `diag_YYYY-MM-DD_<topic>.md` doc (see below)
  rather than contaminating the changes list with findings.

### 3. Close

- Write the **result doc** (`ses<N>_report.md` or `<topic>_report.md`): what was
  done grouped by phase, verification commands + outcomes, complete list of
  changed/created files.
- Append a numbered entry to `ses_summary.md`: dates, rationale, "What was done"
  (numbered, grouped by phase), Result, Changed files. The summary is the
  index — a session absent from it does not exist for future sessions.
- Promote durable facts out of session docs: code-map/index entries, context
  cache, standing rules. Session docs are the archive; the module docs are the
  live state — both must be true at close.

## Document types

| Doc | When | Contents |
|---|---|---|
| `ses<N>_overview.md` | every session | date, scope, categories, methodology, results summary table, list of session files |
| `megaplan.md` | planned implementation | phases with checkbox tasks, file table (file → action), test/deploy stages |
| `ses<N>_changes_list.md` | multi-item implementation | tracking table: `# \| ID \| description \| file \| status`, grouped by priority (P0 critical → P3 cosmetic), legend `[ ] [~] [x] [!]` |
| `ses<N>_problems_and_solutions.md` | problems found | per problem: Context / Symptom / Cause / Solution + `file:line` + before/after code |
| `diag_YYYY-MM-DD_<topic>.md` | investigation-only | mode note ("info only, no edits"), problem description, architecture/data-flow sketch, key-files table, observed data, findings, hypotheses |
| `ses<N>_report.md` | close | done-by-phase, verification (exact commands + results), full changed-files list |
| `ses_summary.md` | close (update) | master index — one numbered entry per session |

## Minimal doc set by session type

- **Implementation:** overview + megaplan + changes_list + report (+ problems_and_solutions if issues arose).
- **Investigation / diagnosis:** `diag_*` doc only; update ses_summary with a one-paragraph entry ("information gathering, no code changes").
- **Planning:** `multi_session_plan.md` or megaplan at session root; ses_summary entry.
- **Single trivial fix:** overview + report is enough — do not manufacture ceremony for a one-line change.

## Conventions

- Numbering is sequential across the project: `ses1 … sesN`. Check `ses_summary.md`
  for the last used number; never reuse or skip silently.
- Change IDs within a session are stable and categorized (e.g. `P-XX` parity,
  `U-XX` UI/UX — adopt the project's category scheme or define one in the
  overview). IDs are how the summary, checklist and report cross-reference.
- Dates and scope in every doc header. A session doc without a scope line is
  impossible to exclude from a future audit.
- Session docs are evidence for the user and future agents — write them as data:
  concrete files, exact commands, measured results. No "should work now" prose.

## Anti-patterns

- Writing session docs only at the end from memory — entries lose causes, files,
  and intermediate hypotheses.
- Changes list abandoned mid-session — stale `[ ]` items read as unstarted work.
- ses_summary entry missing or contradicting the session folder contents.
- Session docs used as the *only* record of an API/structure change — durable
  facts must also land in the module's code-map / context cache.
