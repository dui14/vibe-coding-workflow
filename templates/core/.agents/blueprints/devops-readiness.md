---
blueprint: devops-readiness
generates: devops-readiness
cases: [3]
---
# Blueprint: DevOps Readiness

## Purpose

Defines the project-specific `devops-readiness` skill produced by `derive-skills`.
The generated skill checks that a change can be built, migrated, rolled back, and configured per environment, and that CI would pass. Deploying stays a human or CI step.

## Read first

- `ai-context/02-tech-stack.md`, `ai-context/03-architecture.md`, `ai-context/04-database.md`.
- `Dockerfile`, `docker-compose*.yml`, `.github/workflows/` or other CI config, migration directory, `.env.example`, `Makefile`, IaC files.

## Generated skill must contain

- Frontmatter: `name: devops-readiness` and a description with triggers (for example "ready to deploy", "release checklist", "migration safety", "rollback plan", "CI check").
- When to use.
- Procedure.
- Stack-specific checks (build artifact, migration tool, env var contract, health endpoint).
- Commands.
- Acceptance (runnable).
- Rules.

## Baseline checks

- Clean build from a fresh checkout using the project build command.
- Migrations apply on an empty database and on a copy with data; a down or revert path exists or the rollback is documented.
- Every env var read by code appears in `.env.example` or equivalent; none has a secret committed.
- Secrets come from the environment or a secret manager, not files in the repo.
- Environments (dev, staging, production) are listed with their differences.
- CI workflow runs the same verify commands as `.agents/project.json`.
- Rollback plan: previous artifact or tag, and data compatibility.

## Stack discovery

| Signal in repo | Tools and commands |
|---|---|
| `Dockerfile` | `docker build .`, `hadolint Dockerfile`, `trivy image <image>` |
| `docker-compose*.yml` | `docker compose config`, `docker compose up -d` and a health curl |
| `.github/workflows/` | `actionlint`, `act` for local dry run |
| `prisma/` | `npx prisma migrate deploy`, `npx prisma migrate status` |
| `alembic.ini` | `alembic upgrade head`, `alembic downgrade -1` |
| `migrations/` with goose, golang-migrate | `goose up`, `goose down`, `migrate -path migrations -database <url> up` |
| `*.tf` | `terraform fmt -check`, `terraform validate`, `terraform plan` |
| `k8s/` or `helm/` | `kubectl apply --dry-run=client -f`, `helm lint` |

## Acceptance for the generated skill

- The build command exits 0 on the current repo.
- The migration up and down commands exit 0 against a local disposable database.
- The env var check command lists no variable missing from the example file.
- Each CI lint command it names runs, or has an install line.

## Must not

- Deploy, apply infrastructure, or run migrations against shared or production environments.
- Print or store secret values.
- Add MCP servers or cloud credentials to the repo.
- Invent environments not present in config.
