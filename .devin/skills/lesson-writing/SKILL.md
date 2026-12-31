---
name: lesson-writing
description: Use when a finished task produced a durable, transferable lesson worth persisting — after correcting systematic behavior, resolving a recurring failure, adopting a harness change, or when the user asks to remember something. Owns the cue/lesson/evidence/confidence record format, the granularity band, and the placement decision.
---

# Lesson Writing

A lesson is a reusable operation on future work, not a diary entry. This skill
decides whether a record is earned, at what granularity to write it, and where
it belongs. Guidance, not a script.

**Declining to write is a valid outcome.** A lesson resting on confounded or
single-sample evidence is a guess — narrow it to what the record shows, or
write nothing. An invented attribution poisons the record for every later use.

## The record format

```
cue:        <the SHAPE OF SITUATION this applies to — the trigger pattern>
lesson:     <the operation to perform, checkable; names the component it concerns>
evidence:   <what was observed, where — run/trajectory/artifact references>
confidence: <high|medium|low, and why>
```

- **cue** describes the shape of the situation so it can fire on a different
  matter — the pattern, not this task's facts. "When reconciling figures that
  appear in both a filing and a spreadsheet" — not "for finance tasks".
- **lesson** is stated so it can be applied and checked, and names the
  component it concerns (a skill, a rule in AGENTS.md, a script, a hook).
- **evidence** cites the observation: which run, which trajectory moment,
  which artifact. No evidence attached = a note nobody can audit.
- **confidence** is honest: `low` with a stated reason beats silent `high`.

## The granularity band

Too generic never changes behavior ("be thorough", "double-check your work");
too specific never fires again ("the fee rose to 250 on Jan 1"). Aim between:
a rule that transfers to the next task in the same shape of situation.

- workspace fact: verified HERE, anchored as such — "in this workspace, role
  'HR' maps to position 'HR Manager'; 'Manager' has no open requisition".
- procedure: generalized — "reconcile role names explicitly before joining;
  list unmatched leftovers".
- never: presumed facts — "the fee is 250" as durable memory is a wrong
  anchor for the next task.

Write the FACT ITSELF when the evidence establishes it — "in this workspace,
X maps to Y" — not merely the procedure for rediscovering it; a rule that
tells the agent HOW to find a mapping leaves the hardest step to the agent.
Anchor such facts so a reader can tell fact from procedure.

## Attribution discipline

- Selection compared DELIVERABLES: which output won says little about which
  change caused it. An edit inside an adopted artifact may have contributed
  nothing; an edit in a rejected one may be the thing that worked. Read the
  trajectories, not the verdict.
- A candidate that changed several components at once gives `confounded`
  evidence — prefer that verdict over an invented single-cause story. A
  confounded record is useful; a fabricated attribution is poison.
- A single run is weak evidence in either direction: a defect in 1 of N runs
  is noise; a failure repeating across runs is the strongest signal to act on.

## Placement — where a lesson belongs

Placement is a `harness-design` decision: pick the cheapest component whose
trigger matches the cue's shape.

- **Durable project fact, universal** → AGENTS.md or project memory. Costs
  always-on budget on every run — keep it short, and cut a stale entry to
  pay for a new one.
- **Situation-scoped** (fires only on a shape of task) → the relevant
  SKILL.md, or a new skill if no owner exists. Free until invoked.
- **Mechanical enforcement the model demonstrably skips** → a hook, not
  prose. See `harness-design`.
- **This workspace only** → project notes with the "in this workspace"
  anchor; NOT durable memory, where it would anchor the next task wrongly.

## After writing

- Check the entry against duplication and drift: fold it into an existing
  entry rather than adding a near-twin; restate rather than append when the
  old phrasing no longer holds.
- A lesson you reuse from elsewhere must be re-verified HERE before it is
  promoted to fact: there it was a fact, here it is a hypothesis.
- Report what you wrote, where, and the evidence line — so the next reader
  can audit the chain.

## Related skills

- [harness-design](../harness-design/SKILL.md): placement and cost model.
- [harness-improver](../harness-improver/SKILL.md): the loop that produces
  the records this skill formats.
