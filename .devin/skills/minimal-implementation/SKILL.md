---
name: minimal-implementation
description: Use when designing, implementing, refactoring, or reviewing non-trivial logic where implementation size, control-flow complexity, memory ownership, caching, or process/data-movement cost matters. Owns the minimal-total-complexity decision loop.
---

# Minimal Implementation

Guidance, not a script. Correctness and required performance are part of the contract. Within that contract, prefer the smallest clear implementation; brevity that hides state, control flow, or runtime cost is not simplicity.

## Decision loop

1. Pin down the contract and current consumers: inputs, outputs, failure behavior, timing, and ownership. Do not design for hypothetical consumers.
2. Search before creating. Prefer an existing module, language/runtime builtin, or already-approved dependency over new surface.
3. Choose the shape before coding: data representation, state owner, control-flow pattern, cache placement, and process placement.
4. Implement the smallest complete path. Add no speculative options, wrappers, extension points, compatibility layers, or test-only machinery.
5. Re-read the resulting flow and delete scaffolding, duplication, dead branches, and accidental indirection.

## Complexity budget

Count all costs before choosing a design:

- source surface — lines, files, types, branches, public API, tests;
- cognitive surface — nesting, mutable state, hidden coupling, control transfers;
- runtime surface — allocations, copies, serialization, I/O, synchronization, process crossings;
- maintenance surface — cache invalidation, lifecycle cleanup, migrations, documentation.

A shorter implementation that merely moves logic into shared state, callbacks, or a wrapper is not simpler.

## Control-flow shaping

- Keep the main path reading top-to-bottom.
- Use guard clauses for invalid input and preconditions, then keep the normal path unindented.
- Replace nested branching over the same key with a lookup table or direct dispatch where idiomatic.
- Extract a function only around one coherent decision or operation, named after its result. Extraction that only hides a pyramid is not simplification.
- Default budget: no more than two nested decision/loop levels in one function. Flatten deeper logic with guards, tables, decomposition, or a clearer state machine; keep it deeper only for a concrete correctness or measured-performance reason.
- Do not use exceptions, sentinel return values, or boolean mode flags to disguise normal branching.

## Memory, cache, and process placement

Before introducing state, cache, or concurrency, answer:

1. Who owns the value, and who may mutate it?
2. What is its lifetime: call, request, session, process, or durable?
3. Where is it consumed: same thread, same process, another process, another machine?
4. What costs more: recomputation, memory footprint, serialization, synchronization, or invalidation?
5. What is the cost of stale or partially written data?

Choose the cheapest correct placement:

- Recompute when the calculation is cheap, pure, and not hot.
- Use local memory for hot, small, single-owner, short-lived state.
- Use shared memory or an external store only when sharing across a process boundary requires it; batch or co-locate work to minimize round trips and serialization.
- Use a file cache for expensive reusable artifacts or data that must survive restart; version the format/key, bound and evict entries, and persist atomically.
- Keep one authoritative representation. If memory and file copies both exist, define which one is authoritative and when synchronization happens.

Treat a cache as owned complexity, not free performance. Do not add one without an invalidation/eviction rule and a plausible hit-rate or cost rationale.

## Common rationalizations

- nested condition pyramid → guard clauses or a lookup table;
- repeated branching on the same enum/key → one dispatch point;
- repeated searches inside a loop → build the index/map once;
- copy-transform-copy chains → normalize once at the boundary;
- chatty cross-process calls → batch, stream, or co-locate;
- scattered resource setup/teardown → one owner with paired acquire/release;
- speculative cache/pool/worker → measure the hot path or remove it.

## Verification and boundaries

- Compare total complexity, not line count; include tests and documentation in the cost.
- Run the project's checks. When changing cache, concurrency, or process placement for performance, measure before/after where feasible.
- Use `find-simplifications` for repository-wide removal audits and durable proposals; use this skill while shaping implementation before or during the edit.
- Do not micro-optimize cold paths, weaken correctness, or compress code at the expense of clarity. Project conventions beat generic patterns.
