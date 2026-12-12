---
name: fix-bug
description: Diagnose and fix a reported bug with proof - reproduce with a failing test first (red), fix until it passes (green), run regression tests for the impact radius, and separate flaky tests from real failures. Use for any bug report, error, crash, or wrong behavior.
---

# Fix Bug

## Procedure

1. Gather evidence: the report, logs or stack trace the user gave, recent commits in the area. Use the project's `triage-bug` skill if it exists.
2. Locate the suspected cause and its impact radius (codegraph when indexed, grep for completeness). List affected tests.
3. Plan with `clarify-plan`: suspected cause, solutions, failure cases, regression commands, revert. Wait for approval.
4. Red: write a test that reproduces the bug. Run it and confirm it fails for the reported reason.
5. Green: implement the smallest correct fix. Re-run the new test until it passes.
6. Regression: run acceptance commands and the affected tests. Re-run any failure up to 2 more times; report `flaky` separately from `real`.
7. Report root cause, changed files, commands with exit codes, and how to revert.

## When the bug cannot be a test

For visual or environment-specific bugs, record exact reproduction steps or a Playwright script instead, and confirm the bug appears before fixing. If it cannot be reproduced at all, stop and ask the user. Never fix what you cannot show exists.

## Limits

- At most 3 fix attempts. Then stop and report what was tried.
- If the cause differs from the plan, stop: the plan must be amended and approved again.

## Rules

- Fix the cause, not the symptom.
- Do not weaken, skip, or delete tests to make them pass.
- No unrelated refactors, TODOs, or debug output.
- Preserve architecture and layer boundaries unless the plan says otherwise.
