# Prompt: proof and review

Use after a feature is built. See [proof gate](../concepts/proof-gate.md).

## Prove a feature

```
Read spec/features/[feature].md.
Use the finish-feature skill. Have the scout run every acceptance command
and return the exact commands and exit codes.
Re-run any failure to classify it as real or flaky and report them separately.
Set the row in spec/progress.md to done only if every command passed in this session.
Otherwise leave it todo or blocked and tell me why.
```

## Map and prove a flow

```
Use map-system for the [FLOW] flow: have the scout trace it from the entrypoint,
the planner write docs/system/model.json with file:line on every node and edge,
then run the check and render commands of the skill.
Then use prove-flow on that flow at level L2. List the invariants and failure cases,
and write a plan whose acceptance commands are the property tests. Stop for my approval.
```

## Review

```
Use the code-review skill. Have the reviewer review [PATH or the branch diff] read-only.
Cross-reference the architecture and coding-standards files that exist.
For auth, data, payments, or migrations, use the strong tier.
Return findings ordered by severity with file and line.
```

## Security and secrets

```
Run gitleaks and semgrep on this repo (and trivy if there is a container or lockfile).
Report findings from the command output only. Do not judge from memory.
If findings exist, write a plan to fix them and wait for my approval.
```

## Close out

```
Report: what changed, evidence, files, open risks.
Propose a lesson for .agents/memory/lessons.md only if the cause was non-obvious.
Ask me before pushing or opening a PR. I will merge myself.
```
