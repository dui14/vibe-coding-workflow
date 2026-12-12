---
name: clarify-plan
description: Turn a request into a plan the user approves before any build. Use for every request that changes files - features, bug fixes, refactors, docs, config. Produces spec/plans/<slug>.md with todo, inputs and outputs, solutions, failure cases, tradeoffs, decision, branch or worktree, acceptance commands, and revert steps. Also writes the spec-approval plan after bootstrap or onboarding.
---

# Clarify Plan

## Procedure

1. Read the scout's summary. If it is missing, ask the orchestrator for one; do not explore blindly.
2. Choose a slug: `<type>-<short-name>`, type from `.agents/git.json` prefixes.
3. If `docs/system/model.json` exists, find the flows the change touches (`flows[].id`). List them under Flows. For a flow with `"risk": "high"`, or a change to money, permissions, concurrency, retries, or migrations, run `prove-flow` first and copy its failure cases into Acceptance. If the touched code is not mapped and the change alters a flow, propose `map-system` for that flow as the first todo item.
4. Write `spec/plans/<slug>.md` with the template below. Keep it as short as the task allows.
5. Choose isolation with the rules below.
6. Return. The orchestrator presents the plan and waits for the user.

## Isolation rules

Apply in order; the first match wins.

1. The user named a branch or worktree: use it.
2. Uncommitted changes that are not part of this task: worktree.
3. Two or more writing tasks must run in parallel on overlapping files: one worktree per task.
4. Experiment or spike that may be thrown away: worktree.
5. Otherwise: branch `<prefix>/<short-name>` from the base branch.

Record the rule number as the reason.

## Template

```markdown
# <Title>

Status: awaiting-approval

## Request
<the user's request in one or two sentences, in your own words>

## Assumptions
- <assumption> (confirm?)

## Inputs and outputs
- Inputs: <data, files, user actions>
- Outputs: <behavior, files, responses>
- Touches: <files or modules>

## Solutions
### A. <name>
<how>; files: <list>
Failure cases:
| Case | Trigger | Impact | Handling |
|---|---|---|---|

### B. <name>
...

## Tradeoffs
| Criterion | A | B |
|---|---|---|
| Complexity | | |
| Risk | | |
| Performance | | |
| Reversibility | | |

## Decision
<A or B>, because <reason>. Switch if <condition>.

## Flows
<flow ids from docs/system/model.json, proof file if any, or "none mapped">

## Isolation
<branch name or worktree> (rule N)

## Todo
1. <step> - <role>

## Acceptance
- `<command>` exits 0
- Regression: `<commands for affected tests>`

## Revert
<delete branch / revert commit / remove worktree>
```

Failure-case checklist: empty or invalid input, concurrency, timeouts and network errors, permissions, existing data and migrations, idempotency, size limits.

## Spec-approval form

Used at the end of `bootstrap` and `onboard-codebase`. The context and spec files are already written (uncommitted, on the base branch, which allows documentation). The user reviews them and approves once. That approval covers building every feature listed in `spec/progress.md` as specified.

```markdown
# Spec: <project or scope>

Status: awaiting-approval

## Review these files
- ai-context/<files written>
- spec/features/<files written>
- spec/progress.md

## Assumptions to confirm
- <assumption>

## Build order
| # | Feature | Spec | Acceptance |
|---|---|---|---|
| 1 | <name> | spec/features/<name>.md | `<command>` |

## Verify commands
<proposed .agents/project.json verify.commands>

## Isolation
Branch `feat/<slug>` from the base branch (rule 5). The first commit holds the context and spec.

## Revert
Delete the branch; discard the uncommitted context and spec.
```

A request outside the approved spec (new feature, changed behavior) gets its own plan. Changing a spec file after approval means `Status: amended` on this plan.

## Short form

For one or two files with no behavior change, use only: Title, Status, Request, Touches, Isolation, Todo, Acceptance, Revert.

## Rules

- At least two solutions unless only one is reasonable; then say why.
- Acceptance lines are commands. Prose is invalid.
- Never write `Status: approved`. Only the user approves.
- If an approved plan must change, set `Status: amended` and add `## Amendment` at the top with what changed and why.
- When the work is finished and verified, the planner sets `Status: done` (or `cancelled` if the user drops it). A spec-approval plan is done when every row in `spec/progress.md` is done.
- Failure cases from a proof (`docs/proofs/`) are acceptance lines, each with a command.
