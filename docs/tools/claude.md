# Claude Code

Setup and checks for Claude Code.

## Setup

1. In your project folder run `npx dui14/vibe-coding-workflow` (use `--agents claude` to skip the question).
2. Set the environment variables for the MCP servers you chose: `CONTEXT7_API_KEY` for context7, `GITHUB_PERSONAL_ACCESS_TOKEN` for github. playwright and codegraph need none.
3. Install optional tools: codegraph (`npm install -g @colbymchenry/codegraph`), and `gitleaks`, `semgrep`, and for case 3 `trivy`, `k6`.
4. Restart Claude Code and approve the project MCP servers when it prompts.
5. Run `npx dui14/vibe-coding-workflow doctor`.

Everything is written inside the project. Nothing goes to `~/.claude`.

## Files generated

| File | Purpose |
|---|---|
| `CLAUDE.md` | Contains `@AGENTS.md` so Claude loads the shared rules |
| `.claude/settings.json` | Sets `"agent": "orchestrator"`, default model `opus`, effort, and the hooks |
| `.mcp.json` | The MCP servers you selected |
| `.claude/agents/*.md` | Subagents: scout, planner, builder, worker, reviewer, plus the orchestrator |
| `.claude/skills/` | Skills copied from `.agents/skills/` |

`.agents/` is the source of truth. `sync` regenerates `.claude/` from it, skips files you edited by hand, and removes stale generated files. Existing user JSON keys win on merge, and `CLAUDE.md` and `.gitignore` only get missing lines appended.

## Verify the setup

- `/agents` lists 6 agents.
- Ask "bootstrap this project" with an `idea.md`: it writes `ai-context/` and `spec/`, then stops for `approve`. No code before that.
- `/mcp` lists the servers you enabled.
- Ask the orchestrator to edit a file directly: the guard hook blocks it.
- Ask it to dispatch the builder before you have approved a plan: blocked.
- Try to commit on the base branch: the pre-commit hook blocks it.

## Notes

- The orchestrator prompt replaces Claude Code's default system prompt for the main session.
- `effortLevel` in settings may be ignored by newer models, so effort is also set on each agent file.
- Choose the main model with `/model`. The orchestrator inherits it; subagent models come from `.agents/models.json`. See [agent team](../concepts/agent-team.md).
- Hooks run with `node`, so Node 18+ must be on the PATH of the shell that launches Claude Code.
- File writes through Bash are not path-checked by the guard. See [approval and branches](../concepts/approval-and-branches.md).
