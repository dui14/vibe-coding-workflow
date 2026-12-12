# VS Code + GitHub Copilot

Setup and checks for GitHub Copilot in VS Code.

## Setup

1. In your project folder run `npx dui14/vibe-coding-workflow --agents copilot` (or `--agents claude,copilot` for both).
2. Set the environment variables for the MCP servers you chose: `CONTEXT7_API_KEY` for context7, `GITHUB_PERSONAL_ACCESS_TOKEN` for github.
3. Open the folder in VS Code, trust the workspace, and enable the `chat.useHooks` setting. Hooks do not run otherwise.
4. Start the MCP servers from `.mcp.json` when VS Code asks.
5. Run `npx dui14/vibe-coding-workflow doctor`.

## Files generated

| File | Purpose |
|---|---|
| `.github/copilot-instructions.md` | A short pointer to `AGENTS.md` and the skills. Only missing lines are appended; your text is kept |
| `.github/agents/<role>.agent.md` | Custom agents for every role in `.agents/agents/`, with tools mapped to Copilot aliases |
| `.github/skills/` | Skills copied from `.agents/skills/` |
| `.github/hooks/vibe-coding-workflow.json` | `preToolUse` runs the guard, `userPromptSubmitted` runs approve, `agentStop` runs verify |
| `.mcp.json` | The MCP servers you selected, shared with Claude Code |

Copilot reads `AGENTS.md` natively. A model is written into an agent file only when you set one for its tier in `.agents/models.json` under `"copilot"`; otherwise Copilot uses the model picked in chat.

## What is enforced

- Plan gate: a write outside documentation paths (`baseWritable` in `.agents/git.json`) is denied until a plan in `spec/plans/` is approved with the keyword.
- Writes on the base branch are denied by the guard hook.
- The git pre-commit hook blocks commits on the base branch.

## What is only instruction

- Per-role write scopes from `.agents/team.json`. Copilot hooks do not tell which custom agent is running.
- The orchestrator never writing files. Its agent file has no `edit` tool, but the hooks cannot tell it apart from other agents.
- File writes through the terminal are not path-checked.

## Unconfirmed points

- The accepted format of the `model` field in agent files.
- Copilot also runs hooks from `.claude/settings.json`. With Claude Code installed too, those commands use `$CLAUDE_PROJECT_DIR`, which Copilot may not set. `doctor` warns about this.
- The exact `toolName` and `toolArgs` Copilot sends for every edit tool.

## Manual checklist

VS Code version: ________ Copilot Chat version: ________ Date: ________

- [ ] The agent picker lists 6 custom agents.
- [ ] `/` in chat lists the skills.
- [ ] The MCP servers from `.mcp.json` start.
- [ ] Before approval, an edit to `src/` is denied by the guard hook.
- [ ] Typing `approve` marks the plan approved; the same edit then succeeds.
- [ ] An edit on the base branch is denied.
- [ ] With Claude Code also installed, the hooks from `.claude/settings.json` either run correctly or fail harmlessly.
