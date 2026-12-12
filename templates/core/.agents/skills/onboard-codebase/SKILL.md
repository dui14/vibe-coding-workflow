---
name: onboard-codebase
description: Document an existing, half-built, or undocumented codebase from evidence (Case 2). Use for "onboard this repo", "document what exists", "map this codebase", or when ai-context/ is empty and code already exists.
---

# Onboard Codebase

## When to use

- Source code exists but `ai-context/` is empty, stale, or missing.
- The user adopts a legacy or half-built project and wants the workflow applied.

## Procedure

1. Scout maps the real layout: entrypoints, manifests, build, test, lint, and typecheck commands, layers and module boundaries, data stores, external services. Use CodeGraph when `.codegraph/codegraph.db` exists; otherwise Glob and Grep. Run only read-only commands.
2. Scout returns findings as `file:line` references. Anything not found in code is reported as unknown.
3. Planner writes `ai-context/01-product.md` through `08-mcp-tools.md` from that evidence. Each claim about structure cites `file:line`. Unknowns become entries under an "Open questions" heading, not guesses.
4. Planner proposes `.agents/project.json` with `verify.commands`: only test, lint, and typecheck commands that exist in the repo and were run once to confirm they execute. Record the exit code of each.
5. Planner writes specs in `spec/features/` only for gaps the user names or the scout flagged (missing tests, undocumented behavior). Every acceptance criterion is a runnable command.
6. Run the `derive-skills` skill so project-specific skills are generated from the documented stack.
7. For large or tangled code, run `map-system` for the main flows so later plans can cite them.
8. Write `spec/plans/spec-<scope>.md` with the spec-approval form of `clarify-plan`: files to review, open questions, build order for the gap features, verify commands, branch.
9. Stop. The orchestrator presents the plan, the `ai-context/` files, open questions, and derived skills, and waits for `approve`. That one approval covers building the gap features in `spec/progress.md`.

## Rules

- Never invent architecture, layers, or conventions. If it is not in the code, it is a question.
- Do not modify source code, tests, or configs during onboarding.
- Do not write `.agents/project.json` as final; it is a proposal until the user approves.
- Do not include a verify command that failed to run; list it as a finding.
- Do not start any implementation before the user approves the spec plan. Documentation writes are allowed on the base branch; code writes are not.
- Keep `ai-context/` concise and factual; no marketing language.
- Do not create files for areas that do not apply; mark them `N/A`.
- Prose-only acceptance criteria are invalid.

## Output

- `ai-context/` files filled from evidence, with an "Open questions" section per file where needed.
- `.agents/project.json` proposal containing `verify.commands`, each with the exit code observed.
- `spec/features/<name>.md` for each gap, with runnable acceptance commands.
- Derived project skills in `.agents/skills/`.
- A short report listing unknowns the user must answer.

## Evidence format

- Cite as `path/to/file.ext:42`.
- For a command, record the command line and its exit code.
- For a layer or boundary, cite at least one import or call that shows it.
