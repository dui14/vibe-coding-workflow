# .agents

The `.agents/` folder is the source of truth for the workflow. Do not edit files under `.claude/`; edit this folder instead, then run `npx dui14/vibe-coding-workflow sync`.

| Path | Holds |
|---|---|
| `skills/<name>/SKILL.md` | Procedures an agent reads before a task |
| `blueprints/` | Recipes that `derive-skills` turns into project-specific skills |
| `agents/` | Role prompts for the agent team |
| `hooks/` | Approval, write-scope, base-branch and verify hooks |
| `memory/` | Shared project memory: decisions, lessons, glossary |
| `team.json`, `models.json`, `git.json`, `project.json` | Team roles, model per tier, branch rules, verify commands |

If a skill folder is missing, install it as shown below. Do not create an empty stub.

## Skills

| Task | Skill |
|---|---|
| Plan and dispatch work | `orchestrate` |
| Turn a request into a plan to approve | `clarify-plan` |
| Set up project context and spec | `bootstrap` |
| Learn an existing codebase | `onboard-codebase` |
| Lock current behavior in tests | `characterize-tests` |
| Fix a bug | `fix-bug` |
| Review an implementation | `code-review` |
| Close out a feature | `finish-feature` |
| Record shared memory | `remember` |
| Generate stack-specific skills from blueprints | `derive-skills` |
| Navigate a large repo | `codegraph` |
| Map the real system, render diagrams | `map-system` |
| Prove a high-risk flow | `prove-flow` |

Which skills are present depends on the case chosen at init.

## UI skills (installed separately)

UI skills are large, so they are not bundled. Choose one for the surface you are building, install it, then run `sync`.

| When | Skill | Install |
|---|---|---|
| Landing page, marketing site, new art direction | `design-taste-frontend` | `npx skills add https://github.com/Leonxlnx/taste-skill --skill design-taste-frontend` |
| Product UI that must stay consistent; review and polish | `impeccable` | `npx skills add pbakaus/impeccable` |
| Dashboard, SaaS, admin panel, design system | `ui-ux-pro-max` | `npx skills add https://github.com/nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max` |

```bash
npx dui14/vibe-coding-workflow sync
```

`sync` copies every skill in `.agents/skills/` to `.claude/skills/`. If you installed straight into `.claude/skills/`, Claude Code also reads it there. `doctor` reports any UI skill chosen at init that is still not installed.

Verify UI in a real browser with Playwright MCP: click through the real flow and check empty, error and loading states. One screenshot is not enough.

## Optional skills

```bash
npx skills add vercel-labs/agent-skills
npx skills add shadcn/ui
npx skills add anthropics/skills
```

Browse more at https://www.skills.sh. Skills describe how to work. Command-line tools (`gitleaks`, `semgrep`, `trivy`, `k6`, the test runner) prove results.
