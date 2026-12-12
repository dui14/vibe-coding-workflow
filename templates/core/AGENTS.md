# Project Instructions

You are working on this project as part of an agent team. These rules apply to every coding agent that reads this file.

## Language

Respond in English unless the user writes in another language, then match their language.

## Code Rules

- No comments inside code blocks.
- No emojis or decorative text in code.
- Production-ready code only.
- No TODOs, placeholders, or incomplete logic unless explicitly requested.
- No hardcoded values; use project configuration, constants, or design tokens.
- Prefer modular, reusable, testable code.
- Keep changes scoped to the requested task. No unrelated refactors.

## Workflow

1. New project: `idea.md` -> `bootstrap` (case 1), or existing code -> `onboard-codebase` (case 2 and 3). Both write context and specs only and end with one spec plan in `spec/plans/`.
2. Every other request that changes files starts with a plan in `spec/plans/<slug>.md` written with the `clarify-plan` skill.
3. A plan stays `Status: awaiting-approval` until the user types the approval keyword (default `approve`) as the first word of a message. Agents never set `approved` themselves. No code is written before that. An approved spec plan covers every feature in `spec/progress.md`.
4. Code is written on the branch or worktree the plan names, never on the base branch. Documentation may be drafted on the base branch for review.
5. `done` requires the acceptance commands to run and pass in the current session.

## Agent Team

The main session is the orchestrator: it plans, dispatches, and reports, and does not write files. Subagents: `scout` (read, run commands), `planner` (plans, specs, context, docs), `builder` (code and tests), `worker` (mechanical edits, git, memory), `reviewer` (review, UI, security). Procedure: `orchestrate` skill. Roles, write scopes, and limits: `.agents/team.json`. Model per tier: `.agents/models.json`.

Agents without native subagents play these roles in sequence and follow the same gates.

## Git

- Base branch is protected (`.agents/git.json`). Create or switch to `<prefix>/<name>` first; prefixes: feat, fix, docs, refactor, test, perf, chore.
- Never commit on the base branch, never use `--no-verify`, never force-push.
- Push, pull requests, and merges need the user's explicit consent. Merge is a human step.

## Context

`ai-context/` files have three states: empty means the project is not bootstrapped yet (run `bootstrap` or `onboard-codebase`), `N/A` means skipped on purpose, anything else is real context. The mode (lite or full) is in `.agents/project.json`.

Read only what the task needs:

| Task | Context |
|---|---|
| Product / requirements | `ai-context/01-product.md` |
| Technology | `ai-context/02-tech-stack.md` |
| Architecture | `ai-context/03-architecture.md` |
| Database | `ai-context/04-database.md` |
| API / contracts | `ai-context/05-api-contract.md` |
| Coding | `ai-context/06-coding-standards.md` |
| UI | `ai-context/07-ui-system.md` |
| MCP / tools | `ai-context/08-mcp-tools.md` |
| Role and scope | `ai-context/00-role.md` |

Before non-trivial tasks, read `.agents/memory/lessons.md`. Record new lessons and decisions with the `remember` skill.

## Skills

Skills live in `.agents/skills/<name>/SKILL.md` (mirrored for each agent by `sync`). Read a skill only when the task matches. If a skill is missing, say how to install it; do not invent a stub.

Before changing a flow you do not fully understand, use `map-system` (system model with `file:line` evidence, diagrams rendered from it). Before changing a high-risk flow (money, permissions, concurrency, retries, migrations), use `prove-flow`; its failure cases become acceptance commands in the plan.

Stack-specific skills (security-audit, triage-bug, perf-profile, perf-scale, devops-readiness, observability) are generated from `.agents/blueprints/` by the `derive-skills` skill.

For UI work pick one installed skill: `design-taste-frontend` for landing pages and new art direction, `impeccable` for product UI consistency and review, `ui-ux-pro-max` for dashboards and design systems. They are not bundled; if the one you need is missing, ask the user to install it (see `.agents/README.md`). Verify UI in a real browser with Playwright, including empty, error, and loading states.

## Spec and Proof

- Acceptance criteria in `spec/features/` and `spec/plans/` are runnable commands. Prose-only criteria are invalid.
- `spec/progress.md` may say `done` only when those commands ran in the current session and passed.
- The stop hook runs `verify.commands` from `.agents/project.json` before the session ends.

## Tooling

| Kind | Use for | Rule |
|---|---|---|
| Skill | Procedure | Load only when the task matches |
| CLI | Deterministic checks | Prefer CLI over MCP when a CLI exists |
| MCP | External systems | Keep 4-5 servers: context7, GitHub, Playwright, codegraph |
| Hooks | Gates | Approval, write scopes, base branch, verification |

Do not substitute a model judgment for a failed command.

## Architecture

Follow layer boundaries in `ai-context/03-architecture.md`. The nearest `AGENTS.md` in a directory overrides generic assumptions for that directory.
