# Case 3: Scale a finished product

## When to use

The application works and is in use. The work is about performance, reliability, operations, and safe change. Choose it in the init question or with `--case 3`.

## What init installs

- Base skills: orchestrate, clarify-plan, code-review, finish-feature, fix-bug, remember, derive-skills, map-system, prove-flow.
- Case skills: onboard-codebase, characterize-tests, codegraph. There is no bootstrap skill in this case.
- MCP servers (defaults): context7, github, playwright, codegraph.
- Blueprints: security-audit, triage-bug, perf-profile, perf-scale, devops-readiness, observability.
- Recommended CLI tools: gitleaks, semgrep, trivy, k6.
- Optional UI skills, installed separately. See [tooling](../concepts/tooling.md#ui-skills).

Blueprints are not shipped as skills. derive-skills turns them into real skills fitted to your stack after onboarding.

## Flow

1. Run init in the repo.
2. Ask the orchestrator to onboard. The scout collects facts: build and test commands, dependencies, deploy setup, existing monitoring.
3. Run the CLI tools yourself or ask the scout to: `gitleaks`, `semgrep`, `trivy`, and a baseline `k6` run. Results are evidence, not model judgment.
4. The planner writes one spec per goal (for example, reduce p95 latency, add alerts, harden the container) and a spec plan with the build order. Each goal lists at least two solutions with failure cases and a revert path. Flows that move money, run concurrently or retry go through map-system and prove-flow first; their failure cases become acceptance commands.
5. You review and type `approve` once for that order. Builder and worker stay blocked until then. A new goal later gets its own plan and `approve`.
6. Each change is verified with before and after measurements, using the acceptance commands in the spec.
7. The reviewer reviews each change. Auth, data, payments, and migrations escalate the reviewer to the strong tier.

## What to review at each gate

- Baseline numbers: are they measured on a realistic environment, with the command recorded?
- The target: acceptance commands must express the target (for example a k6 threshold that exits non-zero when missed).
- Revert: how to undo the change in production, not only in git.
- Isolation: risky changes should run in a worktree or a branch you can discard.
- Observability: a change that cannot be measured after deploy is incomplete.

## Notes

- If you add a logs or metrics MCP server, keep it read-only and keep the enabled set at 4 or 5 servers. See [tooling](../concepts/tooling.md).
- Enable GitHub branch protection on the base branch yourself; the local protections do not replace it. See [approval and branches](../concepts/approval-and-branches.md).
