# Approval and branches

## Plan lifecycle

The planner writes `spec/plans/<slug>.md` using the clarify-plan skill. A plan contains: request, assumptions, inputs and outputs, at least two solutions with failure cases, tradeoffs, decision, isolation, todo, acceptance commands, and revert. Tiny changes use a short form.

Bootstrap and onboarding end with a spec plan (spec-approval form). It lists the context and spec files to review and the build order. Your one `approve` on it covers building every feature in `spec/progress.md`; a request outside that spec gets its own plan.

| Status | Meaning |
|---|---|
| awaiting-approval | Written by the planner. Nothing may be built. |
| approved | Set by the approve hook after you type the keyword. Includes `Approved-at`. |
| amended | The plan changed after approval. A new approval is required. |
| done | Acceptance commands ran and passed. |
| cancelled | Abandoned. |

## Approving

Type `approve` as the first word of your message, optionally `approve <slug>` when several plans are open. The `UserPromptSubmit` hook (`approve.mjs`) sets `Status: approved` and `Approved-at`. Agents cannot do this: the guard hook blocks them from setting `approved`. The keyword is configurable in `team.json` under `approval.keyword`.

To change an approved plan, set `Status: amended`; builder and worker are blocked again until you approve.

## What each hook enforces

| Hook | Event | Enforces |
|---|---|---|
| `guard.mjs` | PreToolUse on Edit, Write, MultiEdit, NotebookEdit | Orchestrator cannot write; per-role write scopes; approval for builder and worker; base-branch protection; plan status protection |
| `dispatch.mjs` | PreToolUse on Agent | Approval before builder or worker dispatch; unknown agents blocked except Explore, Plan, claude-code-guide |
| `approve.mjs` | UserPromptSubmit | Turns your `approve` into `Status: approved` |
| `verify.mjs` | Stop | See [proof gate](proof-gate.md) |
| `protect-base.mjs` | git pre-commit via `.githooks/` | Blocks commits on the base branch |

## Isolation rules

Configured in `.agents/git.json` (base branch auto-detected from `origin/HEAD`, else `main` or `master`; strategy `branch`; branch prefixes feat, fix, docs, refactor, test, perf, chore; worktree folder `.worktrees`). The orchestrator picks the first rule that matches:

1. You named the isolation you want.
2. There are unrelated uncommitted changes: use a worktree.
3. Parallel writers touch overlapping files: one worktree each.
4. A throwaway spike: use a worktree.
5. Otherwise: a branch.

## What a worktree is

A git worktree is a second working folder, checked out on its own branch, that shares the same repository. It lets two lines of work coexist without touching each other's files. Costs: dependencies are reinstalled in the new folder, dev servers need different ports, and the branch must be merged back. That is why a plain branch is the default.

## Base-branch protection layers

1. `AGENTS.md` rule: agents are told not to work on the base branch.
2. Guard hook: blocks writes on the base branch, except documentation (`baseWritable`: `spec/`, `ai-context/`, `docs/`, `AGENTS.md`, `.agents/project.json`, `.agents/skills/`). This lets bootstrap write the spec for review before any branch exists. Code always needs a branch.
3. Git pre-commit hook: blocks commits on the base branch for every tool and for humans. The first commit of a new repo is allowed. Init sets `core.hooksPath` to `.githooks`.
4. GitHub branch protection: not installed by this tool. Enable it yourself in the repository settings.

`--no-verify` is never used by agents.

## Limitations

- File writes done through Bash (redirects, `sed -i`, scripts) are not path-checked by the guard hook. The pre-commit hook still blocks committing them to the base branch.
- Local hooks can be bypassed by someone who removes them or changes `core.hooksPath`. Server-side branch protection is the only hard stop.
- Merging is always yours. Push and PR happen only with your consent.
