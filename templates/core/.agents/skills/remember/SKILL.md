---
name: remember
description: Record project memory shared by the team in .agents/memory/. Use after a non-obvious root cause, an architecture or tooling decision, a mistake an agent repeated, or a project-specific term. Also read lessons.md before non-trivial tasks.
---

# Remember

## Files

| File | Holds |
|---|---|
| `.agents/memory/decisions.md` | Decisions with context, options, choice, consequences |
| `.agents/memory/lessons.md` | Mistakes and non-obvious root causes, with how to avoid them |
| `.agents/memory/glossary.md` | Project terms and their meaning in this codebase |

## When to write

- A bug whose root cause was not obvious from the symptom.
- An agent made the same mistake twice.
- A decision between real alternatives (library, pattern, data shape, workflow).
- A term that means something specific here.

## When not to write

- Anything git history, the code, `AGENTS.md`, or `ai-context/` already records.
- Routine fixes with obvious causes.
- Secrets, tokens, credentials, personal data.
- Temporary state of the current task.

## Procedure

1. Read the target file. If an entry already covers the point, update it instead of adding a new one.
2. Append using the format in that file. Use absolute dates (YYYY-MM-DD).
3. Keep each entry under 8 lines. Link related entries by title.
4. When an entry turns out to be wrong, delete or correct it.
