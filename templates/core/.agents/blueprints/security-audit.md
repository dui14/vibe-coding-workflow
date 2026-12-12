---
blueprint: security-audit
generates: security-audit
cases: [1, 2, 3]
---
# Blueprint: Security Audit

## Purpose

Defines the project-specific `security-audit` skill produced by `derive-skills`.
The generated skill proves a change or the whole repo has no known secrets, vulnerable dependencies, or obvious authz and input-validation gaps, using tools that fit the detected stack.

## Read first

- `ai-context/02-tech-stack.md` and `ai-context/03-architecture.md` for languages, frameworks, auth model, trust boundaries.
- `ai-context/05-api-contract.md` for endpoints and expected authorization.
- Manifests and configs: `package.json`, lockfiles, `pyproject.toml`, `go.mod`, `Cargo.toml`, `Dockerfile`, `.github/workflows/`, `.env.example`.

## Generated skill must contain

- Frontmatter: `name: security-audit` and a description with concrete triggers (for example "security audit", "scan for secrets", "check dependencies for vulnerabilities", "review auth on this endpoint").
- When to use.
- Procedure.
- Stack-specific checks (authz, input validation, session handling, output encoding for the real framework).
- Commands (exact, copy-pasteable, installed or with install line).
- Acceptance (runnable).
- Rules.

## Baseline checks

- Secret scan: `gitleaks detect --source . --no-banner` (and `gitleaks protect --staged` for pending changes).
- Dependency audit using the stack's native auditor.
- Static analysis: `semgrep --config auto` plus rulesets matching the stack.
- Authz review of every touched route, handler, or job: who may call it, what is checked.
- Input validation review: every external input reaches a validator before use.
- No secrets in logs, error messages, or committed `.env` files.

## Stack discovery

| Signal in repo | Tools and commands |
|---|---|
| `package.json` | `npm audit --audit-level=high`, `semgrep --config p/javascript --config p/typescript` |
| `pyproject.toml` or `requirements.txt` | `pip-audit`, `bandit -r .`, `semgrep --config p/python` |
| `go.mod` | `govulncheck ./...`, `gosec ./...` |
| `Cargo.toml` | `cargo audit` |
| `pom.xml` or `build.gradle` | `mvn org.owasp:dependency-check-maven:check`, `semgrep --config p/java` |
| `Gemfile` | `bundle audit check --update`, `brakeman` |
| `Dockerfile` | `trivy image <image>`, `trivy config .` |
| `*.tf` | `trivy config .`, `checkov -d .` |
| Any repo | `gitleaks`, `semgrep --config auto` |

## Acceptance for the generated skill

- Every command in its Commands section runs on the current repo and exits 0, or exits non-zero with a real finding that is reported.
- Each tool it names is either present (`<tool> --version` exits 0) or has an install line in the skill.
- The skill states the exit-code rule: any non-zero exit blocks `done`.

## Must not

- Invent tools that are not installed without stating how to install them.
- Include tools for stacks not found in the repo.
- Write to production systems or call live third-party services.
- Add MCP servers; use CLI.
- Silence or baseline findings without user approval.
