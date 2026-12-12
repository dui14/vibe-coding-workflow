# Contributor Instructions

These rules are for developing this repository. The file that ships to users is `templates/core/AGENTS.md`.

## Layout

| Path | Purpose |
|---|---|
| `bin/cli.mjs` | CLI entry (`npx dui14/vibe-coding-workflow`) |
| `cli/` | Commands (`init`, `sync`, `doctor`), writer, manifest, detection |
| `cli/adapters/` | One adapter per coding agent. Phase 1: `claude.mjs` |
| `registry/` | Neutral MCP server list and case definitions |
| `templates/core/` | Everything copied into a user project, agent-independent |
| `tests/` | `node --test` suites (unit and end-to-end) |
| `docs/` | User documentation |
| `PLAN.md` | Phase 2: adapters for other agents |
| `BENCHMARK.md` | Predicted and measured before/after results |

## Rules

- Zero runtime dependencies. Node 18+ standard library only.
- No comments inside code, no emojis.
- Generated adapter files are never edited by hand; change `templates/core/.agents/` or the adapter.
- Hook scripts in `templates/core/.agents/hooks/` keep pure logic in `lib.mjs` so it can be unit tested.
- A new agent adapter is one file `cli/adapters/<agent>.mjs` with a default export: `id`, `label`, `detect`, `plan`, `generatedPrefixes`, and optionally `order`, `defaultModels`, `jsonFiles`, `doctor`. It is loaded automatically; do not edit `index.mjs`. Shared helpers live in `cli/adapters/_shared.mjs`. It ships with `tests/adapter-<agent>.test.mjs` and `docs/tools/<agent>.md`.
- Hooks are shared by every agent. Non-Claude tools call them with `--tool <id>`; input is normalized in `lib.mjs`.
- Every behavior change needs a test. Run `npm test` before proposing a change; all tests must pass.
- Keep `README.md` short; details belong in `docs/`.
