# System model format

File: `docs/system/model.json`. Checked by `scripts/system-model.mjs check`.

```json
{
  "version": 1,
  "commit": "a1b2c3d",
  "nodes": [
    { "id": "api.orders.create", "kind": "entry", "label": "POST /orders", "evidence": "src/routes/orders.ts:14" },
    { "id": "orders.service", "kind": "module", "label": "OrderService.create", "evidence": "src/orders/service.ts:31" },
    { "id": "db.orders", "kind": "store", "label": "orders table", "evidence": "db/schema.sql:8" },
    { "id": "stripe", "kind": "external", "label": "Stripe API" }
  ],
  "edges": [
    { "id": "e1", "from": "api.orders.create", "to": "orders.service", "kind": "call", "evidence": "src/routes/orders.ts:20", "status": "verified", "trace": "npm run test:e2e -- orders" },
    { "id": "e2", "from": "orders.service", "to": "stripe", "kind": "http", "label": "create payment intent", "evidence": "src/orders/service.ts:44", "status": "static-only" },
    { "id": "e3", "from": "orders.service", "to": "db.orders", "kind": "write", "evidence": "src/orders/service.ts:52", "status": "static-only" }
  ],
  "flows": [
    { "id": "checkout", "name": "Checkout", "entry": "api.orders.create", "steps": ["e1", "e2", "e3"], "risk": "high" }
  ]
}
```

## Fields

| Field | Rule |
|---|---|
| `version` | Always `1` |
| `commit` | Short hash the model was built from. Used for drift warnings |
| `nodes[].kind` | `entry`, `module`, `store`, `external`, `job`, `queue`, `ui` |
| `nodes[].evidence` | `path:line` relative to the project root. Optional only for `external` |
| `edges[].kind` | `call`, `read`, `write`, `publish`, `subscribe`, `http`, `render`, `schedule` |
| `edges[].status` | `static-only` (seen in code), `verified` (code and runtime), `runtime-only` (runtime only) |
| `edges[].trace` | Command that observed the edge at runtime. Required for `verified` and `runtime-only` |
| `edges[].evidence` | `path:line`. Optional only for `runtime-only` |
| `edges[].label` | Optional text for sequence diagrams |
| `flows[].steps` | Edge ids in order. Each step must start at the entry or at a node an earlier step reached |
| `flows[].risk` | `low` (default) or `high` |

## What `check` reports

- Errors: bad JSON shape, duplicate ids, unknown nodes or edges, a missing evidence file, a line number past the end of the file, a flow step that jumps to an unreached node, `verified` without a trace.
- Warnings: an evidence file changed since `commit`, or `commit` is missing or unknown. `--strict` turns warnings into a failure.

## Not in the model

State diagrams and ER diagrams come from `ai-context/04-database.md` and the code directly. If you add one to `docs/system/`, put the commit hash in its header and cite `file:line` for every state or entity.
