---
blueprint: perf-profile
generates: perf-profile
cases: [2, 3]
---
# Blueprint: Performance Profile

## Purpose

Defines the project-specific `perf-profile` skill produced by `derive-skills`.
The generated skill finds a CPU, memory, or I/O hotspot with the runtime's own profiler and proves an optimization with before and after measurements recorded as commands.

## Read first

- `ai-context/02-tech-stack.md` for runtime and versions.
- `ai-context/03-architecture.md` for the code path under suspicion.
- Manifests, test and benchmark scripts, `.agents/project.json` verify commands.

## Generated skill must contain

- Frontmatter: `name: perf-profile` and a description with triggers (for example "profile this", "why is this slow", "find the hotspot", "high CPU", "memory leak").
- When to use.
- Procedure.
- Stack-specific checks (runtime flags, how to load the profile output, how to isolate the code path).
- Commands.
- Acceptance (runnable).
- Rules.

## Baseline checks

- Reproducible workload: a command that exercises the slow path with fixed input.
- Before measurement: the command and its numbers (wall time, CPU, allocations) saved.
- Profile captured and top frames named with `file:line`.
- After measurement with the same command and the same environment.
- Correctness tests still pass after the optimization.
- Improvement stated as numbers from the two runs, never estimated.

## Stack discovery

| Signal in repo | Tools and commands |
|---|---|
| `package.json` (Node) | `node --cpu-prof <entry>`, `node --heap-prof <entry>`, `clinic flame` |
| `pyproject.toml` (Python) | `py-spy record -o profile.svg -- python <entry>`, `python -m cProfile -o out.prof <entry>`, `scalene` |
| `go.mod` | `go test -bench . -cpuprofile cpu.out`, `go tool pprof -top cpu.out` |
| `Cargo.toml` | `cargo bench`, `perf record`, `cargo flamegraph` |
| JVM (`pom.xml`, `build.gradle`) | `jcmd <pid> JFR.start`, async-profiler |
| Browser frontend | Lighthouse CLI `lighthouse <url> --output json` |
| Ruby (`Gemfile`) | `stackprof`, `rbspy record` |

## Acceptance for the generated skill

- The workload command runs on the current repo and exits 0.
- The profiler command named for the detected runtime runs and writes an output file, or the skill states the install line.
- A before/after pair of runs is documented with the exact commands.

## Must not

- Optimize without a profile pointing at the code.
- Change behavior; correctness tests must pass unchanged.
- Profile production processes.
- Commit profile artifacts unless the plan asks for it.
- Add MCP servers.
