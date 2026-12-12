---
name: characterize-tests
description: Lock the current behavior of legacy code with tests before changing it. Use for "characterization test", "golden master", "before refactor", "pin current behavior", or when a plan touches code with no tests.
---

# Characterize Tests

## When to use

- A plan modifies or refactors code that has no tests or weak tests.
- The user wants proof that behavior did not change.

## Procedure

1. Take the target from the approved plan in `spec/plans/<slug>.md`. Limit scope to the files and functions the plan will change.
2. Builder lists the target's observable behavior: inputs, outputs, side effects, errors, and boundary values. Read the code and run it to see actual results.
3. Record what the code does now, not what it should do. Capture outputs as assertions, snapshots, or golden files stored beside the tests.
4. Make tests deterministic: fixed seeds, frozen time, fixtures instead of live services, no network, stable ordering, temporary directories for file output.
5. Run the new tests on the unchanged code with the project test command. Show the command and exit code 0. If a test fails or flakes, fix the test, not the code.
6. List suspected bugs found along the way as separate findings with `file:line` and the observed output. Do not fix them and do not encode obviously wrong output without marking the test name or a finding entry as "current behavior, suspected bug".
7. Run the tests a second time to confirm stability.
8. Only now allow the planned changes. After the change, the same tests must still pass, or each difference is an intentional behavior change listed in the plan.

## Rules

- Do not change production code while writing characterization tests.
- Do not judge correctness in the tests; record facts.
- Do not weaken or delete a characterization test to make a change pass; update it only for a behavior change the plan approves.
- No network, wall-clock, or random dependence in these tests.
- Every test must be runnable by a single command that is listed in the report.
- Do not claim coverage; report only the commands run and their exit codes.
- Report suspected bugs to the user; they decide whether to plan a fix with `fix-bug`.

## Output

- Test files and golden files added, with paths.
- The test command and its exit code on unchanged code, run twice.
- Findings list: suspected bugs with `file:line` and observed output.
- Behavior intentionally left uncaptured, with the reason.

## Determinism checklist

- Seed every random source.
- Freeze or inject the clock.
- Replace network and database calls with fixtures or a disposable local instance.
- Sort unordered collections before comparing.
- Normalize paths, ids, and timestamps in snapshots.
