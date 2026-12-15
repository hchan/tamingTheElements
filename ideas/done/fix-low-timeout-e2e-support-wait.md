---
status: done
added: 2026-12-15
priority: high
---

# Fix red main: no-low-test-timeouts flagged e2e-support-wait.test.ts

The e2e-support-wait unit test (merged earlier today) passed `{ timeout: 1234 }` to a fake page; the guard
`tests/repo/no-low-test-timeouts.test.ts` read it as a per-test timeout below the global one and the PC gate froze main.
Both lines now carry `timeout-floor-ok:` with the reason. Lesson: builders must run the whole `tests/repo` project, not only their own file.
