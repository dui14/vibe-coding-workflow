---
name: map-system
description: Build a system model of the real codebase (docs/system/model.json) and render diagrams from it - flowcharts and sequence diagrams that match the code, with file:line evidence on every node and edge. Use for "map the system", "draw the architecture", "sequence diagram of checkout", before changing a flow you do not understand, and as input for prove-flow.
---

# Map System

Agents do not draw diagrams freehand. They write a model with evidence, a script checks it against the code, and the same script renders the diagrams. A diagram that disagrees with the code is a bug in the model.

## Roles

| Step | Who |
|---|---|
| Scan entrypoints and trace calls | scout (read-only) |
| Write `docs/system/model.json` | planner |
| Run `check` and `render` | scout |
| Runtime verification commands | scout (runs existing tests); builder only for new tracing tests in an approved plan |

## Procedure

1. **Scope.** Whole system for an overview, or one flow (for example `checkout`) when a change is planned. Keep the model to what the request needs.
2. **Static scan.** The scout finds entrypoints (routes, handlers, jobs, CLI commands, UI screens) and traces callees. Use the `codegraph` skill when `.codegraph/` exists; otherwise Grep and Glob. Every finding is a `file:line`.
3. **Write the model.** The planner writes `docs/system/model.json` in the format in `references/model-schema.md`. Record the current commit (`git rev-parse --short HEAD`). Every edge starts as `static-only`.
4. **Compare with context.** Compare the model with `ai-context/03-architecture.md` and `ai-context/05-api-contract.md`. List every mismatch under "Mismatches" in the report. Do not silently fix either side.
5. **Verify at runtime (when the model is used to decide a change).** Run the existing e2e or integration tests, with request logging or tracing if the project has it. An edge seen in both code and runtime becomes `verified` with `trace` set to the command. An edge seen only at runtime (dynamic dispatch, reflection) is added as `runtime-only`. An edge never seen at runtime stays `static-only`: it may be dead code or an error path, so report it.
6. **Check.** `node .agents/skills/map-system/scripts/system-model.mjs check`. Fix every error. Warnings mean code changed after the recorded commit.
7. **Render.** `node .agents/skills/map-system/scripts/system-model.mjs render` writes `docs/system/diagrams.md` (overview flowchart plus one sequence diagram per flow). Never edit that file by hand.
8. **Mark risk.** Set `"risk": "high"` on flows that move money, change permissions, run concurrently, retry, or migrate data. High-risk flows go to `prove-flow` before they change.

## Keeping it current

- `finish-feature` runs `check`. A drift warning on a touched flow means the planner updates the model and the scout renders again.
- `check --strict` fails on drift; use it in CI if the team wants diagrams to stay exact.

## Rules

- No node or edge without `file:line` evidence, except `external` nodes and `runtime-only` edges, which need a trace instead.
- Unknown is a valid answer. Put it in the report; do not invent an edge.
- Do not model more than the request needs. A small accurate model beats a complete guessed one.
- The model is the input for `prove-flow`. Flow ids in plans and proofs refer to `flows[].id`.

## Output

- `docs/system/model.json`
- `docs/system/diagrams.md` (generated)
- Report: flows mapped, mismatches with `ai-context/`, `static-only` edges worth a look, open questions.
