---
blueprint: observability
generates: observability
cases: [3]
---
# Blueprint: Observability

## Purpose

Defines the project-specific `observability` skill produced by `derive-skills`.
The generated skill reads logs and metrics with read-only access, verifies after merge that a given error stopped occurring, and checks alert and SLO definitions as commands.

## Read first

- `ai-context/02-tech-stack.md` and `ai-context/03-architecture.md` for services and where they run.
- `ai-context/08-mcp-tools.md` for existing log or metrics access.
- Logging and metrics config, alert rule files, dashboards as code, deployment manifests, CI workflows.

## Generated skill must contain

- Frontmatter: `name: observability` and a description with triggers (for example "check the logs", "did the error stop", "verify after deploy", "alert rules", "SLO").
- When to use.
- Procedure.
- Stack-specific checks (log format and fields, request id, metric names, alert files).
- Commands.
- Acceptance (runnable).
- Rules.

## Baseline checks

- Access is read-only and uses CLI first. At most one read-only MCP server may be proposed, and only with user approval.
- Error query defined: a command that counts occurrences of the error signature in a time window.
- Post-merge verification: count before merge, count after deploy over the same window length, both recorded; pass means zero or below the stated threshold.
- Alert rules validated for syntax and linked to a runbook or owner.
- SLO definition present with target, window, and the query that measures it.
- Logs contain no secrets or personal data in the sampled output.

## Stack discovery

| Signal in repo | Tools and commands |
|---|---|
| Docker or compose | `docker logs --since 1h <container> \| grep <signature> \| wc -l` |
| Kubernetes manifests | `kubectl logs --since=1h -l app=<name>`, `stern` |
| Prometheus rules | `promtool check rules <file>`, `promtool query instant <url> '<expr>'` |
| Loki or Grafana config | `logcli query '<selector>' --since=1h` |
| AWS config | `aws logs filter-log-events --log-group-name <g> --filter-pattern <p>` |
| GCP config | `gcloud logging read '<filter>' --freshness=1h` |
| Sentry config | `sentry-cli` read commands with a read-scoped token |
| OpenTelemetry config | `otelcol validate --config <file>` |

## Acceptance for the generated skill

- Each read command runs against the available environment (local logs at minimum) and exits 0.
- The count command returns a number for a known signature.
- Alert rule validation exits 0 on current files, or fails on a real syntax finding.
- The skill documents the exact credentials scope required and that it is read-only.

## Must not

- Use write or admin credentials, silence alerts, or edit dashboards in production.
- Add more than one MCP server, or any that can write.
- Claim an error stopped from absence of logs without confirming the service was running and receiving traffic.
- Store log excerpts containing secrets.
