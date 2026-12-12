# Codex CLI

Setup and checks for the OpenAI Codex CLI.

## Setup

1. In your project folder run `npx dui14/vibe-coding-workflow --agents codex` (or pick Codex CLI in the question).
2. Set the environment variables for the MCP servers you chose: `CONTEXT7_API_KEY` for context7, `GITHUB_PERSONAL_ACCESS_TOKEN` for github.
3. Start `codex` in the project and trust the folder when asked. Codex loads `.codex/config.toml`, `.codex/agents/` and `.codex/hooks.json` only in a trusted project.
4. Run `/hooks` and approve the three project hooks. Until you do, nothing is enforced.
5. Run `npx dui14/vibe-coding-workflow doctor`.

## Files generated

| File | Purpose |
|---|---|
| `.codex/config.toml` | One `[mcp_servers.<name>]` table per selected server. Tables you already have are kept, and the main model is never set |
| `.codex/agents/*.toml` | scout, planner, builder, worker, reviewer. Instructions come from `.agents/agents/`; `model` is written only when `.agents/models.json` has a `codex` entry for the tier |
| `.codex/hooks.json` | PreToolUse (guard), UserPromptSubmit (approve), Stop (verify). Merged; your keys win |

Not generated: rules and skills. Codex reads `AGENTS.md` and `.agents/skills/` natively. The main Codex session is the orchestrator, so there is no orchestrator role file.

MCP headers are translated: `Authorization: Bearer ${VAR}` becomes `bearer_token_env_var`, other `${VAR}` headers become `env_http_headers`, literal headers become `http_headers`.

## What is enforced

- Plan gate: the guard reads `apply_patch` and file tool input; a write outside documentation paths (`spec/`, `docs/`, and the other documentation paths in `.agents/git.json`) needs a plan in `spec/plans/` with `Status: approved`. Only the user sets that, by typing `approve`.
- Base branch: writes on the base branch are blocked.
- Git pre-commit hook: blocks commits on the base branch, whatever tool runs them.

Only instruction, not enforced: the orchestrator never writing files itself, role write scopes, and dispatch rules. Codex has no role identity in hook input, so the guard cannot tell the main session from a subagent. Writes made through shell commands are not path-checked.

## Unconfirmed

- Whether Codex sends hook input for subagent tool calls the same way as for the main session.
- Whether `PreToolUse` without a matcher fires for MCP tool calls.
- Whether `model_reasoning_effort` in a role file overrides the session effort.

## Manual checklist

Codex version: ______  Date: ______

- [ ] Trust prompt shown on first start; `/mcp` lists the selected servers.
- [ ] `/hooks` lists guard, approve, verify; approved.
- [ ] The five roles are available as subagents.
- [ ] Ask for a code change on a feature branch before approval: the patch is blocked.
- [ ] Type `approve` with a plan awaiting approval: the plan is marked approved, the same patch now applies.
- [ ] A patch on the base branch is blocked.
- [ ] A commit on the base branch is blocked by the pre-commit hook.
