# Vibe-coding Workflow

![](https://komarev.com/ghpvc/?username=dui14&label=Views&color=3b82f6&style=for-the-badge)   ![](https://img.shields.io/github/stars/dui14/vibe-coding-workflow?style=for-the-badge&color=facc15&label=Stars)   ![](https://img.shields.io/github/forks/dui14/vibe-coding-workflow?style=for-the-badge&color=8b5cf6&label=Forks)   ![](https://img.shields.io/badge/dynamic/json?style=for-the-badge&color=22c55e&label=Clones&query=$.count&url=https://raw.githubusercontent.com/dui14/vibe-coding-workflow/main/.github/traffic.json)  

<p align="center">
  <img src="https://duii.dev/media/projects/vibe-coding-workflow/workflow-800.webp?v=99fd660d" alt="Vibe-coding Workflow: idea, context and specs, approval, build, verified" width="800">
</p>

> One prompt. Structured context. Human-reviewed specs. Verified implementation.

Describe your idea. The agent writes the project context and feature specs. You review them and approve. Then the agents build feature by feature, and a feature counts as done only when its acceptance commands pass.

Works with **Claude Code**, **VS Code + GitHub Copilot**, **Codex CLI** and **Gemini CLI**.

---

## Which case are you in?

| Case | Starting point | First thing you ask |
|---|---|---|
| **1. Build from nothing** | An idea. No code yet. | Write `idea.md`, then: `bootstrap this project` |
| **2. Half-built source** | Code exists, incomplete or undocumented. | `onboard this codebase` |
| **3. Scale a finished product** | The app works. You need scale, ops, reliability. | `onboard this codebase` |

The installer detects your case. All three cases follow the same flow below. In cases 2 and 3, the agent reads your code instead of `idea.md`.

---

## Quick start

Requires Node.js 18+, git and one of the supported tools.

```bash
cd your-project            # empty folder or existing repo
git init                   # only if it is not a git repo yet
npx dui14/vibe-coding-workflow
```

The installer asks a few questions: use the arrow keys to move, Space to select (where several answers are allowed), and Enter to confirm. Then set the environment variables it prints (`CONTEXT7_API_KEY`, `GITHUB_PERSONAL_ACCESS_TOKEN`) and open the folder in your tool.

Case 1, from idea to working code:

1. Describe your idea in `idea.md`.
2. Ask: `bootstrap this project`
3. Read the files it lists, then type `approve`.
4. Watch it build. Each feature is reported with the commands that prove it works.

### Supported tools

The installer detects the tools you use; pick others with `--agents`. All of them read the same `AGENTS.md`, skills and hooks.

| Tool | Context entry | What it gets | Approval gate |
|---|---|---|---|
| Claude Code | `CLAUDE.md` | Orchestrator, 5 subagents, skills, hooks, MCP | Enforced by hooks, per role |
| VS Code + GitHub Copilot | `.github/copilot-instructions.md` | Custom agents, skills, hooks, MCP | Enforced by hooks |
| Codex CLI | `AGENTS.md` | Subagents, hooks, MCP in `.codex/config.toml` | Enforced by hooks once trusted |
| Gemini CLI | `AGENTS.md` via `.gemini/settings.json` | Subagents, hooks, MCP | Enforced by hooks once trusted |

Setup per tool: [Claude Code](docs/tools/claude.md), [Copilot](docs/tools/copilot.md), [Codex](docs/tools/codex.md), [Gemini](docs/tools/gemini.md).

---

## How it works

```mermaid
flowchart LR
  IDEA["1. Idea<br/>idea.md"] --> BOOT["2. Bootstrap<br/>agent reads the idea"]
  BOOT --> SPEC["3. Context + specs<br/>ai-context/ + spec/"]
  SPEC --> REVIEW{"4. Human review<br/>you type approve"}
  REVIEW -. "change something" .-> SPEC
  REVIEW --> BUILD["5. Implementation<br/>feature by feature"]
  BUILD --> TEST["6. Testing + code review<br/>acceptance, lint, review"]
  TEST --> DONE["7. Done<br/>progress.md = done"]

  style REVIEW fill:#7B2D16,stroke:#FF9A6A,color:#ffffff
  style TEST fill:#0D5C47,stroke:#5DE2B1,color:#ffffff
```

| Step | What happens | Where |
|---|---|---|
| 1. Idea | You describe the idea in a simple document. | `idea.md` |
| 2. Bootstrap | The agent reads the idea and chooses lite mode (small project) or full mode. | `bootstrap` skill |
| 3. Context + specs | Architecture, database, API contracts, coding standards, and feature specs. Every acceptance criterion is a command, not a sentence. | `ai-context/`, `spec/features/`, `spec/progress.md` |
| 4. Human review | You read the specs and type `approve`. **No coding before approval**: hooks block code writes until you approve. | `spec/plans/spec-<name>.md` |
| 5. Implementation | The agents create a branch and build each feature in the order of `progress.md`. | `AGENTS.md`, `.agents/skills/`, `ai-context/`, `spec/` |
| 6. Testing + code review | Acceptance commands, tests and lint run before the agent may stop. A reviewer checks the code, and the running UI with Playwright. | stop hook, `reviewer` |
| 7. Done | A feature is marked `done` only after all its acceptance commands passed. | `finish-feature` skill |

One `approve` covers every feature in the approved spec. A later request outside that spec, such as a new feature or a change in behavior, gets a short plan and its own `approve`.

### Cases 2 and 3

Steps 1 to 3 change. Everything after them stays the same.

- The agent documents the code you already have. Every claim cites `file:line`, and anything it cannot find becomes an open question instead of a guess (`onboard-codebase`).
- Before refactoring, tests lock in current behavior (`characterize-tests`).
- Skills for your stack are generated from blueprints: security audit, bug triage, performance; case 3 adds scale, devops and observability (`derive-skills`).

Details: [case 1](docs/cases/case-1-greenfield.md), [case 2](docs/cases/case-2-brownfield.md), [case 3](docs/cases/case-3-scale.md).

---

## Key components

| Path | Holds |
|---|---|
| `AGENTS.md` | Shared instructions and workflow rules |
| `.agents/skills/` | Reusable skills (specialized tasks) |
| `ai-context/` | Project context: product, tech stack, architecture, database, API, standards, UI |
| `spec/` | Feature specs, plans waiting for approval, progress |
| `.agents/` | Agent team, model per tier, hooks, shared memory |
| `docs/system/`, `docs/proofs/` | System model, diagrams and flow proofs, created when you ask for them |

---

## Diagrams that match the code, and proofs for risky flows

```
map-system  ──(system model JSON + diagram)──►  prove-flow
     ▲                                              │
     └──────── clarify-plan (failure cases → AC) ◄──┘
```

- **map-system** builds `docs/system/model.json` from the real code, with `file:line` on every node and edge. A script checks it against the code and renders the flowcharts and sequence diagrams. Ask: `map the checkout flow`.
- **prove-flow** proves a flow with invariants, property-based tests, or a model checker (TLA+, Quint). Every invariant points to code and has a command that checks it. Ask: `prove the checkout flow`.
- **clarify-plan** turns each failure case found by the proof into an acceptance command in the next plan.

---

## Behind the scenes

In Claude Code the main session is an orchestrator. It plans and dispatches work, but never writes files itself. Five subagents do the work: `scout` reads and runs commands, `planner` writes specs and plans, `builder` writes code and tests, `worker` handles git and mechanical edits, and `reviewer` reviews. You pick the main model in your tool. Subagent models are set per tier and per tool in `.agents/models.json`.

The other tools get the same roles, but their hooks cannot tell which agent is writing. There the rule is simpler: before `approve`, only docs and specs can be written; code waits for an approved plan.

Agents and humans cannot commit on the base branch (`main`); work happens on a branch. Merging stays with you.

More: [agent team](docs/concepts/agent-team.md), [approval and branches](docs/concepts/approval-and-branches.md), [proof gate](docs/concepts/proof-gate.md), [memory](docs/concepts/memory.md).

---

## UI skills (optional)

These skills are large, so install only the one you need, then run `npx dui14/vibe-coding-workflow sync`.

| Building | Install |
|---|---|
| Landing page, new art direction | `npx skills add https://github.com/Leonxlnx/taste-skill --skill design-taste-frontend` |
| Product UI, review and polish | `npx skills add pbakaus/impeccable` |
| Dashboard, SaaS, design system | `npx skills add https://github.com/nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max` |

---

## Commands

| Command | What it does |
|---|---|
| `npx dui14/vibe-coding-workflow` | Set up the workflow in the current folder |
| `npx dui14/vibe-coding-workflow sync` | Regenerate the tool files (`.claude/`, `.github/`, `.codex/`, `.gemini/`) after you edit `.agents/` |
| `npx dui14/vibe-coding-workflow doctor` | Check the setup: config, hooks, env vars, tools |

| Option | Meaning |
|---|---|
| `--agents <list>` | Tools to set up: claude, copilot, codex, gemini |
| `--case <1\|2\|3>` | Skip case detection |
| `--mcp <list>` | MCP servers (context7, github, playwright, codegraph), or `none` |
| `--ui <list>` | UI skills to install; init prints the commands |
| `--dir <path>` | Target folder (default: current folder) |
| `--no-team` | Let the main session write files itself |
| `--dry-run` | Show what would be written |
| `-y`, `--yes` | Accept every default |

Init never overwrites your files. Existing files are skipped, JSON settings are merged with your values kept, and running it again is safe.

---

## Documentation

- Cases: [1 build from nothing](docs/cases/case-1-greenfield.md), [2 half-built source](docs/cases/case-2-brownfield.md), [3 scale](docs/cases/case-3-scale.md)
- Concepts: [agent team](docs/concepts/agent-team.md), [approval and branches](docs/concepts/approval-and-branches.md), [proof gate](docs/concepts/proof-gate.md), [memory](docs/concepts/memory.md), [tooling](docs/concepts/tooling.md)
- Prompts: [bootstrap](docs/prompts/bootstrap.md), [build](docs/prompts/build.md), [proof](docs/prompts/proof.md)
- Setup: [Claude Code](docs/tools/claude.md), [VS Code + Copilot](docs/tools/copilot.md), [Codex CLI](docs/tools/codex.md), [Gemini CLI](docs/tools/gemini.md)

---

## Contributing

Contributions are welcome. Open an issue or a pull request.

## Support

Open a [GitHub Issue](https://github.com/dui14/vibe-coding-workflow/issues).

## License

MIT. See `LICENSE`. Copyright (c) 2026 KHANG LUONG.
