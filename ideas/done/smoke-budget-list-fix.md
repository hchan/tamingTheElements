---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Fix playwright --list for smoke budget

`playwright test --list --grep @smoke` exited 1 on main: `tests/e2e/a11y.spec.ts` used `__dirname`, undefined in ES module scope, so
the spec failed to load and `tests/repo/smoke-budget.test.ts` ("@smoke set") went red. Fixed by resolving the axe fixture with
`fileURLToPath(new URL('./fixtures/axe-moderate.json', import.meta.url))`. The list now exits 0 and the test passes (3 of 3).
