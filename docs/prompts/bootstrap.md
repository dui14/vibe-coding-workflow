# Prompt: bootstrap (case 1 and 2)

Use after init. Paste into Claude Code. The orchestrator plans and delegates; you review and type `approve`.

## Case 1: from idea.md

```
Read idea.md and AGENTS.md.
Bootstrap this project with the bootstrap skill.

Choose lite or full context:
- Lite if it is a small site, script, or tool with no database, no auth, and few screens.
- Full otherwise.

Have the planner write the ai-context files for that mode, spec/features/ with
acceptance criteria as runnable commands, spec/progress.md with every status todo,
and spec/ui/ in full mode for features with UI. Mark files that do not apply as N/A.
Record the mode and verify commands in .agents/project.json.

Finish with a spec plan in spec/plans/ (spec-approval form): the files to review,
the assumptions you made from gaps in idea.md, and the build order with one
acceptance command per feature. Do not create src/ and do not install dependencies.
Stop and wait for my approval. After I approve, build every feature in order.
```

## Case 2 and 3: existing code

```
Read AGENTS.md. Onboard this codebase with the onboard-codebase skill.

Have the scout collect facts: stack, layout, entry points, build and test commands.
Have the planner fill ai-context/ from those facts only. Do not invent modules.
Set verify.commands in .agents/project.json. List gaps and risks.

Finish with a spec plan in spec/plans/ (spec-approval form) covering
characterization tests and the missing features, in build order.
Stop and wait for my approval.
```

## After the plan

Edit anything wrong, then reply `approve`. That one approval covers every feature in the spec. To change something first, tell the orchestrator what to change; the planner updates the files and asks again.
