# Prompt: build a feature

Use once the spec is accepted. Each prompt produces a plan first; nothing is built until you type `approve`.

## Source structure (first time only)

```
The spec is accepted. Read AGENTS.md and the ai-context files that exist, skipping N/A files.
Plan the src/ folder structure following the documented architecture.
Structure only: correct imports, empty exports, no logic.
Wait for my approval.
```

## A feature

```
Take the next todo row in spec/progress.md: [FEATURE].
Read spec/features/[feature].md and the context it references.
Plan it with clarify-plan, including isolation and the acceptance commands.
After I approve: worker creates the branch, builder implements, scout verifies,
reviewer reviews. Report with evidence.
```

## UI work

```
Feature: [SCREEN / SECTION]. Read spec/ui/[screen].md if it exists, else the feature spec.
Use the UI skill that is installed in .agents/skills/ or .claude/skills/. If none is installed, tell me which one to install.
Handle default, loading, error, empty, and success states. Mobile first.
Use only documented design tokens.
After building, drive the running app with Playwright and check each state.
```

## A bug

```
Bug: [DESCRIPTION, steps, expected, actual].
Use the fix-bug skill: evidence, impact radius, plan for my approval,
red test first, then the fix. Separate flaky tests from real failures.
Do not push or open a PR without asking me.
```
