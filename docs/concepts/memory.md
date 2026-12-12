# Memory

Three kinds of memory exist. Only the first two are managed by this workflow.

| Kind | Location | Shared | Purpose |
|---|---|---|---|
| Project memory | `.agents/memory/` (`decisions.md`, `lessons.md`, `glossary.md`) | Yes, committed | Decisions and why, non-obvious lessons, project vocabulary |
| Personal notes | `CLAUDE.local.md` | No, gitignored | Your own preferences and reminders |
| Tool memory | Claude's auto memory, outside the project | No | Managed by Claude Code. This workflow does not touch it. |

## Project memory files

- `decisions.md`: a choice that was made, the alternatives, and the reason.
- `lessons.md`: something learned the hard way that a future agent would not guess.
- `glossary.md`: domain terms and what they mean in this project.

## The remember skill

Agents write project memory through the remember skill, and read `lessons.md` before non-trivial tasks.

Write when:

- a bug's root cause was not obvious from the symptom
- an agent made the same mistake twice
- a decision was made between real alternatives
- a term means something specific in this project

Do not write:

- anything that git history, the code, `AGENTS.md` or `ai-context/` already records
- routine fixes
- secrets, tokens, credentials or personal data
- temporary task state

Before adding an entry, check whether one already covers the point. If it does, update that entry instead. Use absolute dates (YYYY-MM-DD) and keep each entry under 8 lines. If an entry turns out to be wrong, correct or delete it.

You can edit the memory files by hand. Because they are plain markdown under `.agents/`, they are reviewed in pull requests like any other file.
