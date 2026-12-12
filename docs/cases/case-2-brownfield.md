# Case 2: Half-built source

## When to use

Code exists but is incomplete, undocumented, or has unknown test coverage. Init auto-detects existing source; you can force it with `--case 2`.

## What init installs

- Base skills: orchestrate, clarify-plan, code-review, finish-feature, fix-bug, remember, derive-skills, map-system, prove-flow.
- Case skills: bootstrap, onboard-codebase, characterize-tests, codegraph.
- MCP servers (defaults): context7, github, playwright, codegraph. The codegraph server needs `npm install -g @colbymchenry/codegraph`.
- Blueprints: security-audit, triage-bug, perf-profile.
- Recommended CLI tools: gitleaks, semgrep.
- Optional UI skills, installed separately. See [tooling](../concepts/tooling.md#ui-skills).

No `idea.md` is created. Your existing files are never overwritten.

## Flow

1. Run init in the repo. Existing `AGENTS.md`, `CLAUDE.md`, `.gitignore`, and JSON config are merged, not replaced.
2. Ask the orchestrator to onboard the codebase. The scout reads the code and runs the existing tests and build to collect facts. The onboard-codebase skill records what exists (stack, layout, entry points, data, risks) into `ai-context/`.
3. derive-skills generates real project skills from the blueprints and what onboarding learned. For tangled code, map-system maps the main flows into `docs/system/`.
4. The planner writes the gap specs (missing tests, undocumented behavior, unfinished features) and one spec plan with the build order. Nothing in the source changes yet.
5. You review and type `approve`. That one approval covers the whole build order.
6. characterize-tests runs first: tests that pin down current behavior before anything changes. Flaky tests are separated from real failures. Then each gap feature is built, verified and reviewed in order.
7. Work outside that spec later gets its own short plan and `approve`.

## What to review at each gate

- Onboarding output in `ai-context/`: correct stack, correct commands, no invented modules. Fix anything wrong by hand.
- Whether a file is `N/A` on purpose or empty because it was not filled.
- The characterization plan: which behavior is pinned, and which tests are known flaky.
- Gap specs in `spec/features/`: acceptance lines must be runnable commands.
- Any plan that touches auth, data, payments, or migrations: the reviewer is escalated to the strong tier for these.

## Notes

- Unrelated uncommitted changes in your working tree make the orchestrator use a worktree instead of a branch. See [approval and branches](../concepts/approval-and-branches.md).
- `.agents/project.json` `verify.commands` is set during onboarding; the stop hook then runs them. See [proof gate](../concepts/proof-gate.md).
