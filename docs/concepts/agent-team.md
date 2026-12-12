# Agent team

The team is defined in `.agents/team.json`. For Claude Code, `sync` generates `.claude/agents/*.md` and the settings from it.

## Roles

| Role | Tier | Does | Writes |
|---|---|---|---|
| orchestrator | inherit (main session) | Plans the work, dispatches subagents, relays results, talks to you | Nothing. It never writes files. |
| scout | fast | Reads code, runs commands and tests, re-runs flaky tests, collects evidence | Nothing |
| planner | strong | Writes specs, context, and plans | `spec/`, `ai-context/`, `docs/`, `AGENTS.md`, `.agents/skills/`, `.agents/project.json` |
| builder | default | Code and tests | Source files; denied `.agents/`, `.claude/`, `.githooks/`, `spec/`, `ai-context/`. Needs an approved plan. |
| worker | fast | Mechanical edits, git branches and worktrees, memory, PRs (only with your consent) | Broad, except hooks, team/model/git config, `spec/plans/`. Needs an approved plan. |
| reviewer | default | Read-only review of code, UI, and security | Nothing |

The orchestrator is the main Claude Code session, selected by `"agent": "orchestrator"` in the Claude settings.

## Tiers and models

Roles name a tier, not a model. `.agents/models.json` maps tiers to models per agent:

| Tier | Claude Code |
|---|---|
| strong | opus |
| default | sonnet |
| fast | haiku |

The orchestrator uses `inherit`: it runs whatever you pick with `/model`. The generated settings default the main model to `opus`.

## Changing models and effort

1. Edit `.agents/models.json` to remap a tier, or edit a role's `tier` or `effort` in `.agents/team.json`.
2. Run `npx dui14/vibe-coding-workflow sync`.

Default effort is `medium`; scout and worker are set to `low`. Files you edited by hand under `.claude/` are skipped by `sync` and reported by `doctor`.

## Parallel work

- Read-only agents (scout, reviewer) can always run in parallel.
- Writers run in parallel only on non-overlapping files. Otherwise they run one after another, or each gets its own worktree.
- `maxParallel` is 3. `maxAttempts` is 3 for any fix loop.

## Escalation

Auth, data, payments, and migrations escalate the reviewer to the strong tier (`escalate` in `team.json`).

## Subagent return format

Every subagent ends with:

```
STATUS: done | blocked | failed
SUMMARY: what happened
EVIDENCE: commands run and results
FILES: files changed
NEXT: suggested next step
```

The orchestrator relies on EVIDENCE; a claim without a command result is not accepted.

## Turning the gate off

For a project where you want the main session to write files directly:

- Run init with `--no-team`, or
- Set `"orchestratorOnly": false` in `.agents/team.json` and run `sync`.

The approval gate and base-branch protection are described in [approval and branches](approval-and-branches.md).
