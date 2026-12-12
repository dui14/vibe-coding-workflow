---
name: bootstrap
description: Turn idea.md (or a redesign request) into project context and feature specs, then stop for one user approval before any code. Use for "bootstrap this project", "start from my idea", or when ai-context/ is empty in a new project.
---

# Bootstrap

Use this skill only when initializing a new project or redesigning its AI development context.

## Goal

Create a minimal, consistent project context that allows coding agents to work without loading unnecessary information.

## Mode

Choose **lite** or **full** from `idea.md` and repo size.

| Mode | When | Write |
|---|---|---|
| Lite | Small project: landing page, script, tool; no DB/auth; few screens | Exactly three files: `ai-context/01-product.md`, `ai-context/02-tech-stack.md`, `ai-context/06-coding-standards.md`. Fold role, one-page architecture, and UI tokens into those files. |
| Full | Multi-layer app | `ai-context/00-role.md` through `ai-context/08-mcp-tools.md` |

In lite mode, write `N/A - lite mode, see 01, 02, 06.` into every other `ai-context/` file. Record the mode in `.agents/project.json` (`"mode": "lite"` or `"full"`).

Context files have three states: empty means not bootstrapped yet, `N/A` means skipped on purpose, anything else is real context.

## Flow

```
idea.md -> bootstrap writes ai-context/ + spec/ -> user reviews, types approve -> build feature by feature -> done
```

There is exactly one approval. Bootstrap writes only documentation, which is allowed on the base branch before any branch exists, so it needs no plan of its own. It ends with a spec-approval plan (`clarify-plan`, spec-approval form). When the user types `approve`, that approval covers building every feature in `spec/progress.md`. No source code is written before it.

## Procedure

1. Inspect the repository structure.
2. Inspect package manifests, lockfiles, build configuration, and existing documentation.
3. Identify the actual runtime, frameworks, databases, external services, and development tools. For Case 1 (empty repo), use `idea.md` only and state assumptions.
4. Identify architectural layers and their boundaries.
5. Create or update `ai-context/` using the chosen mode.
6. Update the root `AGENTS.md` only for project-specific rules. Preserve the workflow, team, and git sections.
7. Add local `AGENTS.md` files only where a directory has distinct rules or boundaries.
8. Keep project skills under `.agents/skills/<name>/`. Only create a skill folder this workflow already ships or the user asked to add. Do not invent extra skill names.
9. Write `spec/features/` with **runnable** acceptance criteria (commands). Write `spec/progress.md` with status `todo` and the acceptance command on each row. Write `spec/ui/` only in full mode when UI exists.
10. Propose `verify.commands` in `.agents/project.json`: the test, lint, and type-check commands that exist (or will exist) for this stack. The stop hook runs them before the session ends.
11. Remove duplicated, obsolete, or overly detailed rules from `AGENTS.md`.
12. Verify that documented architecture matches the actual codebase when code exists.
13. Suggest running `derive-skills` once the stack is known.
14. Write `spec/plans/spec-<project-slug>.md` with the spec-approval form of `clarify-plan`: files to review, assumptions, build order with one acceptance command per feature, verify commands, branch.
15. **Stop.** The orchestrator shows the plan and the files and waits for `approve`. Do not create `src/` or implement features before that.

## After approval

1. Worker creates the branch from the plan. The uncommitted context and spec move with it; worker commits them first (`docs: project context and spec`).
2. For each row of `spec/progress.md` in order: builder implements, scout runs the acceptance command, reviewer reviews, `finish-feature` marks the row done and commits.
3. When every row is done, the planner sets the spec plan to `Status: done`. The orchestrator offers a push and pull request.

## Spec rules

- Each acceptance criterion is a shell or test command, not a sentence.
- `spec/progress.md` must not use status `done` at bootstrap time.
- Do not start the source tree until the user approves the spec plan. The hooks enforce this.

## Context

Use only the information required to define:

- Role and project purpose
- Product requirements
- Technology stack
- Architecture
- Database
- API contracts
- Coding standards
- UI system
- MCP/tools (4–5 servers; prefer CLI for tests and scanners)

## Rules

- Do not invent architecture or requirements.
- Prefer existing implementation over assumptions.
- Do not duplicate project knowledge between `AGENTS.md` and `ai-context/`.
- Keep `AGENTS.md` minimal.
- Do not modify application code unless required by the bootstrap task.
- Preserve working project behavior.
- Skills path is `.agents/skills/<name>/SKILL.md`. If a named skill is missing, give the install command instead of creating an empty folder.
