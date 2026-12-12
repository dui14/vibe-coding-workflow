# Proof gate

Work is done when commands say so, not when code looks right.

## Acceptance criteria are commands

Every feature spec in `spec/features/` lists acceptance criteria as runnable commands: a test runner, `curl`, or a CLI. Prose-only criteria are invalid.

```
npm test -- tests/auth.spec.ts exits 0
curl -sf http://localhost:3000/api/health exits 0
```

If a feature has no UI or no API, the spec says so.

## progress.md

`spec/progress.md` is a proof log, not a wish list. It has one row per feature: feature, acceptance command, status.

| Status | Meaning |
|---|---|
| todo | Not implemented, or acceptance command not yet run |
| blocked | Waiting on a spec change or an external dependency |
| done | Every acceptance command ran in the current session and passed |

`done` is never set from code inspection alone. The finish-feature skill runs the commands and records the exact commands and exit codes.

## verify.commands and the stop hook

`.agents/project.json` holds `verify.commands`, set by bootstrap or onboarding (for example lint, typecheck, tests). When Claude tries to stop and the working tree has changed, `verify.mjs` runs them.

- On failure it blocks the stop and feeds the output back.
- After `maxAttempts` (3) it gives up and reports instead of looping.
- Until bootstrap sets the commands, the hook does nothing.

## Flaky tests

A test that fails then passes on re-run is flaky. The scout re-runs failures and reports flaky tests separately from real failures. A flaky pass is not proof; it is listed under EVIDENCE with its flaky status so you can decide.

## Bug-fix red and green

The fix-bug skill requires a failing test before the fix:

1. Collect evidence and find the impact radius.
2. Plan and get approval.
3. Branch.
4. Write a red test; the scout confirms it fails.
5. Write the fix until green (maximum 3 attempts).
6. Run acceptance and regression tests, flaky ones separated.
7. Review. Record a lesson only if it is non-obvious.
8. Report. Push or PR only with consent; merge is yours.

Cannot-reproduce exception: provide reproduction steps or a Playwright script. If the bug is still not reproducible, stop and ask you.

## Proving flows: map-system and prove-flow

For flows where a bug is expensive (money, permissions, concurrency, retries, migrations), tests on examples are not enough.

1. `map-system` writes `docs/system/model.json`: nodes and edges of the flow, each with `file:line` evidence. `node .agents/skills/map-system/scripts/system-model.mjs check` fails when evidence points to a missing file or line, and warns when the code changed since the model's commit. `render` writes the diagrams in `docs/system/diagrams.md`.
2. `prove-flow` writes `docs/proofs/<flow>.md`: invariants tied to `file:line`, a termination argument for loops and retries, and failure cases. Level L1 is reasoning, L2 (default) turns invariants into property-based tests, L3 uses a model checker (TLA+, Quint, Alloy).
3. `clarify-plan` copies each failure case into the plan's Acceptance as a command. After approval the builder writes the tests, the scout runs them, and the reviewer checks the proof still matches the code.

A proof is `checked` only when every check command ran in the session and exited 0.

## Heavy checks use CLIs

Load tests, vulnerability scans, and secret scans use `k6`, `trivy`, `semgrep`, `gitleaks`. A model's judgment never replaces a failed command.
