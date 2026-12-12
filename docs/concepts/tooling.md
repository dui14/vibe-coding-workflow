# Tooling: skills, CLI, MCP, hooks

Pick the layer by what the need is. Do not turn every need into an MCP server.

| Kind | Use for | Rule |
|---|---|---|
| Skill | Procedure: how to work (`bootstrap`, `code-review`, `fix-bug`, `finish-feature`) | Loaded only when the task matches. Costs nothing when unused. |
| CLI | Deterministic checks: `gitleaks`, `semgrep`, `trivy`, `k6`, the project test runner | Prefer a CLI over MCP when one exists. MCP tool descriptions are loaded every turn; a CLI is not. |
| MCP | External systems: live docs, GitHub, browser, code graph | Keep 4 or 5 servers. Do not grow the list. |
| Hook | Enforcement: guard writes, require approval, run verification before stop | Does not depend on the model remembering. Hooks are Node scripts in `.agents/hooks/`. |

Agents already have workspace file tools. Do not add a filesystem MCP server.

## Tool-first rules

- Before writing library-specific code, fetch live docs (context7) instead of relying on training memory.
- Before calling UI work done, drive the running app (Playwright) and click through the flow, including empty, error, and loading states.
- Before marking `spec/progress.md` as `done`, run the acceptance commands in the shell.

## MCP servers

| Server | Purpose | Use when | Env var |
|---|---|---|---|
| context7 | Version-accurate library documentation | Implementing against anything in `02-tech-stack.md`; version-sensitive APIs; type errors that suggest a version mismatch | `CONTEXT7_API_KEY` |
| github | Issues, pull requests, repository search | Turning findings into issues; opening a PR (only with your consent); reading a dependency changelog | `GITHUB_PERSONAL_ACCESS_TOKEN` |
| playwright | Browser automation against localhost | After a UI section, compare the running screen to the spec; responsive checks; user-flow proof. The dev server must be running. | none |
| codegraph | Symbol, caller, and impact navigation on an indexed graph | Multi-file orientation, finding existing patterns, estimating blast radius. Grep remains the completeness check. Skip it for single-file edits. | none |

codegraph needs `npm install -g @colbymchenry/codegraph` and an index (`.codegraph/codegraph.db`). Defaults per case are in `registry/cases.json`; case 1 omits codegraph.

Set the environment variables in your shell or OS environment, not in committed files. `doctor` reports missing ones.

## Read-only logs and metrics (case 3)

You may add at most one extra server for production logs or metrics. It must be read-only. Prefer a vendor CLI when one exists.

## Do not add by default

filesystem, chrome-devtools, markitdown, sequential-thinking, and similar. If you add one, remove another so the enabled set stays at 4 or 5.

## Adding a server

1. Add it to your MCP config (for Claude Code, `.mcp.json`; user keys win on merge).
2. Document it in `ai-context/08-mcp-tools.md` (full mode): what it does, when to use it, which server it replaces if the count would exceed 5.

## Recommended CLI tools by case

| Case | Tools |
|---|---|
| 1 and 2 | gitleaks, semgrep |
| 3 | gitleaks, semgrep, trivy, k6 |

`doctor` checks that these are installed.

## UI skills

UI skills are not bundled, because they are large. Choose them at init with `--ui`. Init prints the install command for each one you choose, and `doctor` reports the ones still missing.

| Skill | Use for | Install |
|---|---|---|
| `design-taste-frontend` | Landing pages, marketing sites, new art direction | `npx skills add https://github.com/Leonxlnx/taste-skill --skill design-taste-frontend` |
| `impeccable` | Product UI consistency, review and polish | `npx skills add pbakaus/impeccable` |
| `ui-ux-pro-max` | Dashboards, SaaS, design systems | `npx skills add https://github.com/nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max` |

After installing into `.agents/skills/`, run `npx dui14/vibe-coding-workflow sync` to copy the skill to `.claude/skills/`.
