---
blueprint: perf-scale
generates: perf-scale
cases: [3]
---
# Blueprint: Performance and Scale

## Purpose

Defines the project-specific `perf-scale` skill produced by `derive-skills`.
The generated skill sets baselines and budgets, runs a load test against a local or staging target, and checks caching, data growth, and query plans, with pass or fail decided by thresholds.

## Read first

- `ai-context/01-product.md` for expected traffic and latency promises.
- `ai-context/02-tech-stack.md`, `ai-context/03-architecture.md`, `ai-context/04-database.md`, `ai-context/05-api-contract.md`.
- Manifests, ORM/migration config, cache config, existing `perf/` or `k6/` scripts, CI workflows.

## Generated skill must contain

- Frontmatter: `name: perf-scale` and a description with triggers (for example "load test", "will this scale", "p95 latency", "performance budget", "slow query").
- When to use.
- Procedure.
- Stack-specific checks (N+1 queries, pagination, index use, cache keys and invalidation, connection pools).
- Commands.
- Acceptance (runnable).
- Rules.

## Baseline checks

- Budgets recorded in the skill or `ai-context`: p95 latency, error rate, throughput, memory.
- Baseline measured before change and saved as a file or recorded command output.
- Load test with thresholds, for example `k6 run perf/smoke.js` where the script declares `thresholds: { http_req_duration: ['p(95)<300'], http_req_failed: ['rate<0.01'] }`.
- Query plan check for each hot query: `EXPLAIN (ANALYZE, BUFFERS)` or equivalent.
- Data growth check: behavior at 10x current row counts using seeded data.
- Cache check: hit rate and invalidation path identified.

## Stack discovery

| Signal in repo | Tools and commands |
|---|---|
| Any HTTP service | `k6 run <script>`; alternatives `vegeta attack`, `wrk`, `autocannon` |
| `package.json` | `autocannon -c 50 -d 30 <url>`, `clinic doctor` |
| `pyproject.toml` | `locust --headless`, `pytest-benchmark` |
| `go.mod` | `go test -bench . -benchmem ./...` |
| `Cargo.toml` | `cargo bench` |
| Postgres config | `psql -c "EXPLAIN (ANALYZE, BUFFERS) <query>"`, `pg_stat_statements` |
| MySQL config | `EXPLAIN ANALYZE <query>` |
| Redis config | `redis-cli --latency`, `INFO stats` |

## Acceptance for the generated skill

- The load script exists in the repo, runs against a locally started target, and exits 0 within thresholds, or exits non-zero because a threshold failed (a real finding).
- The query plan command runs against the local database and prints a plan.
- Baseline output is stored where the skill says it is.

## Must not

- Run load tests against production or third-party services.
- Invent budgets; take them from `ai-context` or ask the user.
- Install tools silently; give an install line instead.
- Add MCP servers.
