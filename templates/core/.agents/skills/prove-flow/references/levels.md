# Proof levels

## L1 reasoning

- **State machine**: list states and the events that move between them. Each transition cites the edge and `file:line`. Every state is reachable from the start and can reach an end state.
- **Hoare triples**: `{pre} step {post}` for each step that changes data. The post of one step must imply the pre of the next.
- **Invariant**: a statement true before and after every step, for example "an order is paid at most once".
- **Variant (termination)**: a non-negative integer that strictly decreases on every loop or retry, for example `maxRetries - attempt`. If none exists, the flow may not end.
- **Pipelines**: model the stages as a directed graph. A topological order exists only if there is no cycle; the run order must be one of those orders.
- **Throughput (case 3)**: Little's law `L = λW`. With arrival rate λ and time in system W, the queue holds L items on average. If λ is above capacity, the queue grows without bound.

## L2 property-based tests

Common invariant patterns:

| Pattern | Property |
|---|---|
| Idempotency | `f(f(x)) == f(x)`; the same request twice gives one effect |
| Conservation | `sum(in) == sum(out) + sum(failed)`; nothing is lost or duplicated |
| Round trip | `decode(encode(x)) == x` |
| Monotonic state | status only moves forward: `pending -> paid -> shipped`, never back |
| Order independence | applying events in any valid order gives the same final state |
| Bounds | totals never negative; retries never exceed the limit |

Libraries:

| Language | Library | Run |
|---|---|---|
| TypeScript / JavaScript | fast-check | the project test runner |
| Python | Hypothesis | `pytest` |
| Rust | proptest | `cargo test` |
| Go | `testing/quick` or rapid | `go test` |
| Java / Kotlin | jqwik | `gradle test` or `mvn test` |
| C# | FsCheck | `dotnet test` |

Use the library that matches the stack in `ai-context/02-tech-stack.md`. Adding a dev dependency is a plan item that needs approval.

Property tests call the real function or the real HTTP endpoint, not a copy of the logic. Fix the seed in the report when a counterexample is found.

## L3 model checking

- **TLA+** with TLC: good for concurrency, retries, and distributed steps. Write the spec in `docs/proofs/<flow-id>.tla`.
- **Quint**: TLA+ semantics with a typed, code-like syntax. `quint verify` or `quint run`.
- **Alloy**: good for data shapes and constraints (permissions, relations).

Map each variable and action in the spec to an edge in the model (`file:line`). Check the same invariants as L2. Keep the state space small (two or three actors, small bounds) so the checker finishes.

Install the checker only if the plan says L3 and the user approved it.
