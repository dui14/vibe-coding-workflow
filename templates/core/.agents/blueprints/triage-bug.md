---
blueprint: triage-bug
generates: triage-bug
cases: [2, 3]
---
# Blueprint: Triage Bug

## Purpose

Defines the project-specific `triage-bug` skill produced by `derive-skills`.
The generated skill classifies a reported defect, finds its likely source, and picks a reproduction strategy. Its output is the input to `clarify-plan`; it does not fix anything.

## Read first

- `ai-context/02-tech-stack.md` and `ai-context/03-architecture.md` for runtime, layers, and how the app is started.
- `ai-context/08-mcp-tools.md` for any log or error-tracker access already configured.
- Manifests, `Dockerfile`, `docker-compose*.yml`, `Makefile`, logging config, CI workflows, `.agents/project.json`.

## Generated skill must contain

- Frontmatter: `name: triage-bug` and a description with triggers (for example "triage this bug", "production error", "how bad is this", "find where this breaks", "stack trace").
- When to use.
- Procedure.
- Stack-specific checks (where this app logs, how to run it locally, how to run a single test).
- Commands.
- Acceptance (runnable).
- Rules.

## Baseline checks

- Severity classification, recorded with a one-line reason:
  - S1: data loss, security breach, or full outage.
  - S2: major feature broken for many users, no workaround.
  - S3: feature degraded or workaround exists.
  - S4: cosmetic or minor.
- Source location: stack trace frames, log lines, `git log -S<symbol>`, `git log -p -- <path>`, `git blame`, and `git bisect run <test command>` when a good commit exists.
- Reproduction strategy: failing test, script, curl call, or manual steps; state which and why.
- Output block handed to `clarify-plan`: severity, suspected files with `file:line`, reproduction command, open questions.

## Stack discovery

| Signal in repo | Log sources and run commands |
|---|---|
| `package.json` | scripts `dev`/`start`/`test`; logger config (pino, winston); `npm test -- <pattern>` |
| `pyproject.toml` | `logging` config, uvicorn/gunicorn output; `pytest -k <name> -x` |
| `go.mod` | `slog`/zap config; `go test -run <Name> ./...` |
| `Cargo.toml` | `tracing`/`env_logger`; `RUST_LOG=debug cargo test <name>` |
| `Dockerfile` or compose | `docker compose logs --tail=200 <service>` |
| `*.log`, `logs/` | `tail -n 200`, `grep` by request id |
| Sentry or similar config | read-only CLI or exported event, not write access |

## Acceptance for the generated skill

- Each log path and run command it lists exists or runs on the current repo (exit 0), or is marked unavailable with a reason.
- The single-test command it documents runs against a known test and exits 0.
- The severity table is present and the output block format is complete.

## Must not

- Edit source or tests.
- Claim a root cause from reading code alone; mark it "suspected" until a command shows it.
- Read production logs with write-capable credentials.
- Add MCP servers.
