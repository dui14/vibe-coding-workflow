# Gemini CLI

Setup and checks for Gemini CLI.

> Gemini CLI moved free-tier users to Antigravity CLI on 2026-06-18. If you were on the free tier, sign in with a paid plan or an API key, or use Antigravity CLI instead.

## Setup

1. In your project folder run `npx dui14/vibe-coding-workflow --agents gemini` (or `--agents claude,gemini` for both).
2. Set the environment variables for the MCP servers you chose: `CONTEXT7_API_KEY` for context7, `GITHUB_PERSONAL_ACCESS_TOKEN` for github.
3. Optional: set Gemini model names per tier in `.agents/models.json` under `"gemini"` (`strong`, `default`, `fast`), then run `sync`. Without them every subagent inherits the main model, and `doctor` warns about it.
4. Start `gemini` in the project. When it asks whether to trust the project hooks, trust them. Gemini fingerprints project hooks, so it asks again after `sync` changes them.
5. Run `npx dui14/vibe-coding-workflow doctor`.

## Files generated

| File | Purpose |
|---|---|
| `.gemini/settings.json` | `context.fileName: ["AGENTS.md", "GEMINI.md"]`, `mcpServers`, and the hooks `vibe-guard`, `vibe-approve`, `vibe-verify` |
| `.gemini/agents/*.md` | Subagents scout, planner, builder, worker, reviewer (`kind: local`, `model` only when set for the tier) |

Not generated:

- Skills: Gemini reads `.agents/skills/` directly.
- The orchestrator subagent: the main Gemini session is the orchestrator, and Gemini subagents cannot call other subagents.
- `tools` in subagents: they inherit Gemini's tools. Read-only roles are read-only by instruction only.

`settings.json` is merged: your keys win and arrays are unioned. If you already have `context.fileName` as a string (for example `"NOTES.md"`), it is kept as is and AGENTS.md is not added. `doctor` warns; change it to `["NOTES.md", "AGENTS.md", "GEMINI.md"]` yourself.

## What is enforced

| Rule | How |
|---|---|
| Plan gate: no write outside documentation paths without an approved plan in `spec/plans/` | `BeforeTool` hook on `write_file` and `replace` exits 2 |
| Only the user approves a plan | `BeforeAgent` hook marks the plan approved when the prompt is the approval keyword; the guard blocks edits that set `Status: approved` |
| No writes on the base branch | Guard hook, plus the git pre-commit hook in `.githooks/` |
| Verify commands pass before the turn ends | `AfterAgent` hook exits 2 with the failures so Gemini retries, up to `maxAttempts` |

Only instruction, not enforced: which role writes which paths, read-only roles, dispatch rules, and file writes made through shell commands.

## Unconfirmed

- `$VAR` expansion inside MCP `headers` is not confirmed in Gemini's docs. If context7 or github fail to authenticate, put the literal value in your user settings (`~/.gemini/settings.json`), not the project file.
- Subagent `model` names depend on your Gemini account; there are no defaults.

## Manual checklist

Gemini CLI version: ______  Date: ______

- [ ] Gemini asks to trust the project hooks, and `/hooks` lists the three `vibe-` hooks.
- [ ] `/memory show` includes AGENTS.md.
- [ ] `/mcp` lists the servers you enabled.
- [ ] `/agents` lists scout, planner, builder, worker, reviewer.
- [ ] On a feature branch with no approved plan, asking for a code change is blocked by `vibe-guard`.
- [ ] Writing `spec/features/x.md` is allowed.
- [ ] Typing `approve` approves the plan, and the code change then goes through.
- [ ] Committing on the base branch is blocked by the pre-commit hook.
