# Case 1: Build from nothing

## When to use

You have an idea or a problem to solve and no application code yet. Init auto-detects this when the repo has no source; you can force it with `--case 1`.

## What init installs

- Base skills: orchestrate, clarify-plan, code-review, finish-feature, fix-bug, remember, derive-skills, map-system, prove-flow.
- Case skill: bootstrap.
- MCP servers (defaults): context7, github, playwright.
- Blueprint: security-audit (turned into a real skill by derive-skills after bootstrap).
- File: `idea.md` (case 1 only).
- Recommended CLI tools: gitleaks, semgrep.
- Optional UI skills, installed separately: design-taste-frontend (landing pages, art direction), impeccable (product UI review and polish), ui-ux-pro-max (dashboards, design systems). See [tooling](../concepts/tooling.md#ui-skills).

`ai-context/` files are created empty. Empty means not bootstrapped.

## Context mode: lite or full

Bootstrap records the mode in `.agents/project.json`.

| Mode | When | Files |
|---|---|---|
| Lite | Small site, script, or tool; no database, no auth, few screens | `ai-context/01-product.md`, `02-tech-stack.md`, `06-coding-standards.md`. Role, architecture and UI tokens are folded into them. Specs: `spec/features/` and `spec/progress.md`. |
| Full | Multi-layer app: API plus UI, auth, database | `ai-context/00` through `08`, plus `spec/features/`, `spec/ui/`, `spec/progress.md`. |

A file containing `N/A` was skipped on purpose, for example `04-database.md` when there is no database.

## Flow

1. Write `idea.md`. Free text; more detail helps.
2. Ask: `bootstrap this project` (full prompt: [bootstrap](../prompts/bootstrap.md)). The planner writes `ai-context/`, `spec/features/`, `spec/progress.md`, and one spec plan in `spec/plans/`. No code yet.
3. Review the files with the checklist below. Ask for changes, or edit them yourself. Then type `approve`. This is the only approval for the whole spec.
4. The worker creates a branch and commits the context and spec. The builder creates the `src/` structure and then each feature in the order of `progress.md`. The scout runs the acceptance command of each feature.
5. `spec/progress.md` moves to `done` per feature only after its commands pass (see [proof gate](../concepts/proof-gate.md)). The reviewer reviews each feature.
6. When every feature is done, the orchestrator offers a push and pull request. Merging is yours.

A new feature after that, or a change to an approved spec, gets a short plan and its own `approve`.

## idea.md examples

Full mode:

```
I want to build a study schedule manager for university students.
Students can create tasks with deadlines, schedule them into time blocks,
and track their completion progress over time.

Stack: Next.js, Tailwind, Node.js + Express, PostgreSQL, Prisma, JWT auth.
Deploy to Vercel (frontend) + Railway (backend).

Design: clean and minimal, dark mode default, no decorative elements.
```

Lite mode:

```
Personal portfolio for a frontend developer.
Target: recruiters and potential freelance clients.

Sections: hero with name + title, about, skills, selected projects, contact form.
Stack: Next.js + Tailwind, deployed to Vercel. No backend, contact form via Resend.
Design: editorial and typographic, dark background, serif display font.

Use lite context (3 files).
```

## Review gate checklist

Do not approve until you have checked:

- `ai-context/01-product.md`: feature list and non-goals.
- Design tokens (`07-ui-system.md`, or the UI section of `06-coding-standards.md` in lite).
- `spec/features/`: each acceptance line is a command you are willing to run.
- `spec/progress.md`: scope and commands match the features.
- `ai-context/02-tech-stack.md` and `05-api-contract.md`: versions, names, shapes (quick edits).
- The spec plan: assumptions, build order, verify commands.

Architecture and coding standards are usually fine as written.
