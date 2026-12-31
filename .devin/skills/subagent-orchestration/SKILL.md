---
name: subagent-orchestration
description: Use when spawning subagents, designing a division of labor between agents, or judging subagent output — covers spawn economics, specialization, the context contract, file ownership, and the mandatory independence of evaluation between producer and evaluator.
---

# Subagent Orchestration

A subagent is a bounded worker in its own context: it sees only what its spawn
instruction carries, never the main conversation, and returns text. This skill
owns when spawning pays, how to split work, and how evaluation stays honest.
Guidance, not a script.

## Spawn economics

Spawn a subagent for exactly two shapes of work:

- **Bounded sub-task, large input → small answer.** Read twelve documents,
  return one normalised table; scan a subsystem, return the call sites. The
  subagent absorbs context the main agent never pays for.
- **Parallelizable disjoint scopes.** Independent investigations or edits
  over non-overlapping file sets, run concurrently.

A bad trade: the sub-task's output is as big as its input — you pay a whole
extra episode just to move context around. Also never spawn for a single
lookup the parent can do itself, or to dodge a decision that belongs to the
parent.

## Specializations

Name the role in the spawn instruction; it scopes the agent's job and its
expected return.

- **scout / explorer** — read-only investigation: locate code, trace
  dependencies, answer a focused question. Returns findings with file:line
  citations. Never edits.
- **implementer** — writes or edits files inside an owned scope. Returns
  what changed and what it could not finish.
- **verifier / evaluator** — judges an artifact independently of its
  producer (see below). Returns a verdict with evidence, not impressions.
- **adversary** — tries to break a design or artifact: edge cases, misuse,
  failure modes. Returns attacks that worked.
- **synthesizer** — composes several inputs into one output (a merged
  document, a decision memo). Returns the composed artifact plus a per-input
  disposition.

## The context contract — every spawn

Subagents are stateless and cannot ask clarifying questions. Front-load:

- the task, scoped: what to produce, for whom, bounded how;
- the relevant file paths, symbols, and prior findings the subagent needs —
  it cannot see this conversation;
- the return shape: findings format, citations required, what "done" means;
- whether it **investigates** or **may edit** — say it explicitly;
- a fallback for ambiguity: "if X is unclear, report the options rather than
  guessing", not silent improvisation.

## File ownership

- Disjoint write sets: no two agents touch the same files. Overlapping edits
  create unmergeable drift.
- Investigators share the filesystem read-only; only implementers write.
- The parent owns integration: merging subagent outputs is a main-agent
  decision, never delegated implicitly.
- **Specialist groups run sequentially.** When a task needs several
  specializations (e.g. backend then UI then deploy), run the groups in
  order — each consumes the previous group's output. Parallel fan-out is
  for disjoint scopes inside one specialization, not across groups that
  would collide on the same interfaces.

## Consensus protocol — decisions under disagreement

For decisions that carry real cost (architecture, a risky refactor, an
interface contract), use the 2+1 pattern inside a specialization:

1. **Two agents** of the same specialization independently produce a
   decision or candidate plan.
2. **Agreement → execute.** Identical conclusions from independent
   producers are the cheap positive signal.
3. **Disagreement → third agent arbitrates.** Each of the two must spell
   out its solution in full — the concrete approach, its advantages with
   references to real examples or prior decisions in the codebase, and
   honest pros/cons. The arbiter receives both write-ups, not a summary
   of them, and judges neutrally on the merits — the arbiter is a fresh
   evaluator, not a tie-breaking vote for whoever argued loudest.
4. Record the arbiter's choice and the losing option's strongest argument
   in the session docs — a dissent worth hearing once stays findable.

Do not spend the protocol on reversible single-line choices; it exists for
decisions whose reversal costs more than the extra agent.

## Independence of evaluation — mandatory

These are the binding rules; they exist because self-evaluation is the most
common multi-agent failure.

- **Producer ≠ evaluator.** No agent verifies its own work where another
  can. Verification, review and selection are spawned separately.
- **The evaluator sees the request, the artifact and the source material —
  not the producer's self-report.** No claimed coverage, no "I checked X",
  no reasoning to inherit. Claims of what was done are evidence to CHECK,
  not inputs to trust.
- **Blind comparison where feasible.** When choosing between candidate
  outputs, strip provenance: the evaluator is not told which method, model
  or harness produced each candidate. An artifact from the unmodified base
  is a legitimate winner — see `deliverable-review` for the criteria.
- **Adopted is not proven.** A selected output does not establish that its
  method or edits caused the win; a single rollout is weak evidence in
  either direction. Attribute only what the trajectories isolate; label the
  rest confounded.
- **Emptiness is decisive.** A non-delivering run poisons every associated
  edit: report it explicitly and treat its changes as unsafe unless the
  remaining evidence is overwhelming.

## Reports

A subagent's report is only worth what it cites: findings with file:line
pointers, the list of paths actually checked, confidence, and open questions.
"Looks fine" without a checked-paths list is not a report — treat it as
unchecked and say so. The parent re-verifies load-bearing claims that the
final deliverable depends on, the way a cached fact from an earlier task is
a hypothesis, not a fact.

## Related skills

- [harness-design](../harness-design/SKILL.md): when a subagent is the right
  component at all, and the always-on cost model.
- [deliverable-review](../deliverable-review/SKILL.md): the criteria an
  evaluator applies.
- [lesson-writing](../lesson-writing/SKILL.md): recording what a spawn
  pattern actually produced.
