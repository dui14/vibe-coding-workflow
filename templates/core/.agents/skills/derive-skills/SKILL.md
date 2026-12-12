---
name: derive-skills
description: Generate project-specific skills (security-audit, triage-bug, perf-profile, perf-scale, devops-readiness, observability) from the blueprints in .agents/blueprints/ after reading the stack. Use after bootstrap or onboard-codebase, or when the stack changes.
---

# Derive Skills

Some procedures depend on the stack, so they ship as blueprints, not skills. This skill turns each relevant blueprint into a real skill for this repository.

## Procedure

1. Read `ai-context/02-tech-stack.md` and `ai-context/03-architecture.md` (or the lite equivalents). If they are empty, stop: run `bootstrap` or `onboard-codebase` first.
2. Read `.agents/manifest.json` for the case. List blueprints in `.agents/blueprints/` whose `cases` include it.
3. For each blueprint:
   1. Detect the stack signals listed in its Stack discovery table.
   2. Check which listed tools are installed (`<tool> --version`). For missing tools, include the install command; never pretend they exist.
   3. Write `.agents/skills/<generates>/SKILL.md` with every section the blueprint requires.
   4. Run the generated skill's commands once. Record exit codes. A real finding is fine; a command that cannot run is not.
4. List generated skills, commands with exit codes, and missing tools.
5. Stop for user review. After acceptance, the worker runs `npx dui14/vibe-coding-workflow sync` so the agent adapters pick up the new skills.

## Rules

- One skill per blueprint. Do not invent skills without a blueprint unless the user asks.
- Commands must exist in this repo or be installable; cite the manifest or config file that justifies each.
- Never add MCP servers or write to production systems.
- Regenerate, do not patch by hand, when the stack changes.
