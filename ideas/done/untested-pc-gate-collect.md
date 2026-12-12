---
status: done
added: 2026-12-12
priority: medium
sim: no
---
# Unit tests for tools/ci/pc-gate-collect.ts

`pool:check --next` lists tools/ci/pc-gate-collect.ts as untested. Add tests/repo unit tests for failedFromSummary, collect (pending, unreachable, pass, red, fetch failure), resolveReds (ancestor cover) and submitJob (adopt earlier attempt, not-ready, submit error, success) using an injected fake queue, clock and ids.

Result: added tests/repo/pc-gate-collect.test.ts (22 tests: failedFromSummary, collect, resolveReds, submitJob); no production change, no bug found.
