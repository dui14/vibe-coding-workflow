---
name: prove-flow
description: Prove that a flow, pipeline, or sequence is correct using invariants, property-based tests, or a model checker, tied to file:line in the real code. Use before changing a high-risk flow (money, permissions, concurrency, retries, migrations), when the user asks to prove or verify a flow, or when a bug suggests a broken invariant. Its failure cases become acceptance criteria in clarify-plan.
---

# Prove Flow

Mathematics proves the model, not the code. A proof is only worth something when every step of the model points to `file:line` and every invariant has a command that checks it against the running code.

## Input

- A flow in `docs/system/model.json` (`flows[].id`). If the flow is not mapped yet, run `map-system` for that flow first.
- The relevant spec in `spec/features/` if one exists.

## Choose the level

| Level | Use when | Proof | Runnable evidence |
|---|---|---|---|
| L1 reasoning | Low risk, or a first pass | State machine or graph of the flow; pre- and postconditions; invariants; a variant that shows loops and retries end; topological order for pipelines (no cycles) | Table of invariant to `file:line` |
| L2 property tests (default) | Any flow that will change | Each invariant becomes a property-based test | Test command exits 0 |
| L3 model checking | Concurrency, distributed steps, retries, sagas | TLA+, Quint, or Alloy spec of the model; the checker explores all states | `tlc`, `quint verify`, or the Alloy run exits 0 |

Details, invariant patterns, and libraries per language: `references/levels.md`.

## Procedure

1. Read the flow from the model and the code at each edge's evidence. If the code disagrees with the model, stop and update the model first (`map-system`).
2. Write the flow as states and transitions. Name the inputs and the outputs.
3. Write the invariants. Each one gets an id (`I1`, `I2`), a statement, and the `file:line` where it must hold.
4. For loops, retries, and queues, write the variant: a value that strictly decreases and is bounded, so the flow ends.
5. List failure cases: what breaks each invariant (duplicate request, timeout after a write, concurrent update, partial failure, old data). Use the checklist in `clarify-plan`.
6. Pick the level. Write the check command for each invariant. For L2 and L3 the builder writes the tests or spec after the plan is approved; the command goes in the plan's Acceptance.
7. Write `docs/proofs/<flow-id>.md` with the template below.
8. Hand the failure cases to `clarify-plan`: each one becomes an acceptance line with a command.
9. After the tests pass, the scout marks the edges they exercised as `verified` in the model report, and the planner updates the model.

## Template

```markdown
# Proof: <flow name>

Flow: `<flow-id>` in docs/system/model.json (commit <hash>)
Level: L1 | L2 | L3
Status: draft | checked

## Model
States: <list>
Transitions: <from> -> <to> on <event> (edge eN, file:line)

## Invariants
| Id | Statement | Holds at | Check | Level |
|---|---|---|---|---|
| I1 | <statement> | src/x.ts:40 | `<command>` | L2 |

## Termination
<variant and bound, or "no loops">

## Failure cases
| Case | Breaks | Expected behavior | Acceptance command |
|---|---|---|---|

## Gaps
<what this proof does not cover>
```

`Status: checked` only when every Check command was run in this session and exited 0.

## Rules

- No invariant without a location in code and a check command. L1 rows may use a code reference in place of a command, but say so in Gaps.
- Do not claim L3 if no checker ran. Do not claim L2 if the property test does not run against the real function.
- A failing property is a finding, not a proof failure: report the counterexample, then fix the code through the normal plan.
- Keep proofs short. One flow per file.
