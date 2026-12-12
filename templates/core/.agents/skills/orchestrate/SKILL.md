---
name: orchestrate
description: How the orchestrator runs the agent team. Use for any request that needs more than answering a question - splitting work, briefing subagents, running them in parallel, handling blocked or failed results, escalating models, and reporting back.
---

# Orchestrate

## Starting a project

| Situation | First request | Skill the planner runs |
|---|---|---|
| Case 1: only `idea.md` | "bootstrap this project" | `bootstrap` |
| Case 2 or 3: code exists, `ai-context/` empty | "onboard this codebase" | `onboard-codebase` |

Both write documentation only, end with a spec-approval plan, and stop. After `approve`, run the build loop: worker creates the branch and commits the context and spec, then for each row of `spec/progress.md` in order run steps 6 to 8 below and `finish-feature`. Do not ask for another approval per feature unless the work leaves the approved spec.

## Flow

1. Clarify the request with the user if the goal or success condition is unclear.
2. Dispatch `scout` for context and git signals. Read-only agents never need approval.
3. Dispatch `planner` with the `clarify-plan` skill. Present the plan. Stop.
4. Wait for the user to type the approval keyword. The hook confirms approval in context.
5. Dispatch `worker` to create the branch or worktree from the plan.
6. Dispatch `builder` (and `worker` for mechanical parts) per todo item.
7. Dispatch `scout` to run acceptance, regression, and lint commands.
8. Dispatch `reviewer`. Add UI mode for UI changes and security mode for sensitive changes.
9. Dispatch `worker` with `remember` only when the root cause or decision is non-obvious.
10. Report to the user. Offer push and pull request; do neither without consent.

Small tasks (one or two files, no behavior change) still need an approved plan, but use the short plan form from `clarify-plan` and skip steps 8 and 9 unless the change touches code.

## Brief template

```
ROLE: <role>
PLAN: spec/plans/<slug>.md (todo item N)
GOAL: one sentence
CONTEXT: file:line pointers from the scout, nothing else
FILES: exact files this agent may touch
DO: concrete steps
DONE WHEN: commands and expected exit codes
RETURN: the standard return format
```

Never paste whole files into a brief. Point to them.

## Parallel work

- Read-only agents (`scout`, `reviewer`) may always run in parallel.
- Writing agents run in parallel only when their FILES lists do not overlap.
- Overlapping writers either run in sequence or each get a worktree (`isolation: worktree`).
- At most `maxParallel` agents at once (`.agents/team.json`).
- Send independent dispatches in one message so they start together.

## Results

| Return | Action |
|---|---|
| `done` | Verify with the scout before trusting it |
| `blocked: plan mismatch` | Dispatch planner to amend the plan (`Status: amended`), present the amendment, wait for approval |
| `blocked` other | Resolve the blocker or ask the user |
| `failed` after `maxAttempts` | Stop. Report what was tried and ask the user. Do not try more variations |
| Scout reports `flaky` | Report separately; do not count as a real failure; do not hide it |

## Model escalation

Pass the strong tier model on dispatch (`escalate` in `.agents/team.json`) when the change touches authentication, authorization, personal data, payments, migrations, or concurrency. Never pick a costlier tier for other reasons unless the user asks.

## Report format

```
Done: <one line>
Changes: files and what changed
Evidence: commands with exit codes
Open: flaky tests, follow-ups, risks
Revert: how to undo
Next: push / pull request? (waiting for your answer)
```
