---
name: harness-design
description: Use when creating, editing, or reviewing any agent-facing component — skills, hooks, memory files, AGENTS.md/system-prompt-level rules, subagent definitions, helper scripts, plugins — or deciding which component form a new piece of instruction should take. Owns the component-choice decision and the always-on cost model.
---

# Harness Design

A harness is everything around the model that makes it act as an agent: standing
text, on-demand components, and mechanisms inside the tool loop. This skill owns
one question — **which component should a piece of instruction or behavior live
in** — and the cost model that decides it. It is guidance, not a script.

The components differ in two ways that matter: **when they are in context** and
**whether the model can skip them**.

| component | when it is in context | cost |
|---|---|---|
| always-on text (AGENTS.md, system prompt, memory, guardrails) | EVERY turn | every token competes with the agent's own output budget |
| skill (`<name>/SKILL.md`) | loaded ON DEMAND, only when invoked | free until the trigger fires |
| helper script | run on demand via shell | free until invoked |
| subagent | spawned ON DEMAND, runs in its OWN context | a whole extra episode when used |
| hook / plugin | fires INSIDE the tool loop on matching calls | near-zero prompt cost; cannot be skipped |

## The cost model

**Always-on prose is the expensive option.** Every word of it is in context on
every run, competing with the agent's own output budget — and the most costly
failure shape is a run that reasons until the budget is gone and produces
nothing. Adding prose makes that MORE likely, not less. An on-demand component
costs nothing until the moment it is invoked.

**Prose can be stopped reading; a hook cannot.** The tool-loop component is the
only form that enforces something the model cannot skip — and it carries
knowledge that prose would otherwise have to repeat, for free.

## Preference order

Choose the cheapest form that fixes what the evidence shows:

1. **A SKILL** — the default form for new instruction. Anything with a
   recognisable trigger: a procedure for a document type, a format, a recurring
   situation.
2. **A SCRIPT** — a deterministic operation the runs hand-rolled and got wrong,
   or did slowly. Clear inputs, outputs, and failure behavior.
3. **A SUBAGENT** — a bounded investigation whose input is large and whose
   answer is small. See `subagent-orchestration` for the full policy.
4. **A HOOK / PLUGIN** — a recurring mechanical problem in the tool loop. The
   recurring shapes: trimming noisy or oversized tool output before it crowds
   context; appending a targeted hint after an error signature that keeps
   recurring; capping or steering a tool that runs away; blocking a known-bad
   call with a reason that teaches the fix; verifying a write immediately
   after it happens.
5. **ALWAYS-ON TEXT** — last, and only for a short rule that genuinely applies
   to every run. If you add always-on text, cut something else to pay for it.

Match the failure to the lever: a bad tool input gets one bounded fallback and
a stop condition, never blind repetition; a mechanical repetition gets a
script; an ignored invariant — only after repeated evidence that clear prose
is skipped — gets a hook; ordinary sequencing gets concise guidance. Do not
add code for a one-off mistake or automate professional judgment.

## Component rules that discard work silently

These are learned from harnesses that failed validation or ran with dead
parts — check each before shipping a component.

- **Every skill needs a trigger line.** Its directory name must appear
  verbatim in the always-on text, in the same edit: "When <the situation>,
  load the `<name>` skill." An unnamed skill is never opened — it is dead
  weight that costs nothing and does nothing.
- **A skill's helpers travel with it.** A script the skill invokes must ship
  inside the skill (`<skill>/scripts/<file>`), or the skill calls a file that
  does not exist.
- **Frontmatter is a contract.** `name` matching the directory and a
  `description` that names the trigger situation — a vague description means
  the skill never fires at the right moment or fires at the wrong one.
- **Never write runtime-owned files.** Things the host runtime generates —
  manifests, hook registries, resolved configs — are off the editable
  surface; authoring them produces drift the runtime ignores.
- **The deliverable's shape belongs to the request, not to the harness.** A
  component may change HOW the agent works; it must never change WHAT SHAPE
  it delivers. Guidance that adds explanatory columns, renamed headers, or
  restated derivations inside the artifact is changing the deliverable —
  keep agent-facing reasoning out of the artifact.
- **No placeholder syntax in always-on text.** Templating renderers treat
  stray braces and tags as fatal errors; use plain words.

## Subagent shape check

A subagent sees only what its own definition and the call carry — never the
main conversation — and returns text. That makes it worth spawning for
exactly one shape of problem: bounded input large, answer small. It is a bad
trade when the output is as big as the input, because you pay a whole extra
episode just to move context around. Where spawning is unavailable, do not
author subagent files.

## How to decide what to change

Every edit traces to an observed moment — a trajectory, a failure, a
demonstrated skip. For each candidate change ask: which run did what, and
would this component have changed it? If you cannot name the moment, the edit
is speculation and costs context for nothing. Prefer, in order:

1. a DIVERGENCE — runs disagreed on something the agent can clearly do; it
   just needs telling. Cheapest win.
2. a repeated concrete failure — the same error or omission across runs.
3. a risk visible but not yet realised.

Do not fix what runs already got right, and do not restate what the harness
already says clearly — duplicated instruction dilutes the rest. If the
evidence does not argue for any change, leave the tree as it is: **KEEP_BASE
is a real answer, not a failure.**

## Related skills

- [subagent-orchestration](../subagent-orchestration/SKILL.md): spawn
  economics, specialization, evaluation independence.
- [lesson-writing](../lesson-writing/SKILL.md): recording what a harness
  change actually did.
- [harness-improver](../harness-improver/SKILL.md): the evidence loop that
  feeds this skill's edits.
