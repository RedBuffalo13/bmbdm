---
name: harness-improver
description: Use when a class of tasks keeps failing the same way and the harness itself needs systematic improvement — run the propose–probe–compose loop over skills, rules, scripts and subagents using execution evidence, not intuition. Owns the two improvement dimensions (invariant/domain), the evidence bar for edits, and the discipline of keeping the base when the evidence is thin.
---

# Harness Improver

The improvement loop: gather execution evidence, propose minimal harness
edits on two independent dimensions, probe what the edits actually do,
compose one final harness from the contrasts — then record the lesson.
Judgement work throughout; the steps are a scaffold, not a checklist. Uses
`harness-design` for the edit surface, `deliverable-review` for selection,
`lesson-writing` for the record.

## The two dimensions — keep them separate

Every proposal owns exactly one:

- **INVARIANT (how the agent works)** — procedure, tool use, sequencing,
  verification, budgeting, completion. No domain facts; if an edit stops
  making sense when the subject matter changes, it belongs here.
- **DOMAIN (what a practitioner knows)** — the deliverable's expected
  anatomy, controlling sources, consistency relationships, decision rules.
  No generic procedure; if an edit would help just as much on a different
  profession's task, it belongs to invariant.

The split exists so two candidates can propose in parallel without
overwriting each other's concerns — and so a reviewer can route each edit
to the dimension that owns it.

## Step 1 — read the evidence, find the divergence

Variance between runs is the signal. Where all runs did the same thing, the
harness is already determining behavior — leave it. Where they diverged,
the harness is leaving a decision to chance; those points are what to fix:

- Was a required step left implicit, so only some runs performed it?
- Did the agent lack a procedure for a recurring mechanical operation, so
  each run improvised?
- Did tool errors repeat in a way guidance or a helper script would fix?
- Did a run exhaust its budget before producing anything?

A failure repeating across runs is the strongest thing to act on; a defect
in 1 of N is noise — an edit aimed at it is overfitting. Judge the downside
as heavily as the upside: an edit that helps one run and risks emptiness
elsewhere is a bad edit.

## Step 2 — propose, minimally

Every edit traces to a named moment in a run — "at step X the agent did Y,
and this rule/script/skill would have changed it". An edit without a named
moment is speculation that costs context for nothing. Choose the component
form per `harness-design` (skill > script > subagent > hook > always-on,
cutting to pay for always-on text). Commit to the single most defensible
version of the dimension — do not hedge toward an average; a later stage
compares and merges.

## Step 3 — probe on the same task

Run candidate harnesses against the SAME task that motivated them, and
contrast their executions with the base runs. Probe questions: did the
intended mechanism actually fire (was the skill loaded, the rule honored,
the script invoked)? An edit whose trigger never fired changed nothing,
whatever it says on paper. One probe run per candidate is weak evidence —
prefer patterns that repeat or mechanisms visible in the trajectory.

## Step 4 — compose ONE final

Merge what the evidence supports: merge across dimensions where both earned
their place; adopt one candidate wholesale if it is simply the best state;
resolve overlaps rather than concatenating; keep always-on text tiny and
every retained trigger narrow. Any run that produced nothing poisons its
edits — treat them as unsafe unless the remaining evidence is overwhelming.

**KEEP_BASE is a real outcome.** If no candidate demonstrably improved on
base, leave the tree unchanged and say so. Adaptation the evidence does not
support costs context and buys nothing.

## Step 5 — record

Per `lesson-writing`: what each edit did (helped / hurt / no observed
effect / confounded), and at most one durable `cue/lesson/evidence`
entry — only if the edit rows support it. The adopted candidate is not the
only evidence: selection compared deliverables, not mechanisms, so read
trajectories, not the verdict.

## Operating note

This loop also runs small: one task, one candidate, one probe — still
follows the same discipline (named evidence moment → minimal edit →
behavioral contrast → honest record). Scale matters less than the rule that
edits are grounded in observed behavior, never in taste.

## Related skills

- [harness-design](../harness-design/SKILL.md): component choice, cost
  model, validation rules for the edits this loop produces.
- [deliverable-review](../deliverable-review/SKILL.md): the blind criteria
  for judging probe outputs.
- [subagent-orchestration](../subagent-orchestration/SKILL.md): proposer and
  evaluator independence inside the loop.
- [lesson-writing](../lesson-writing/SKILL.md): the record format.
