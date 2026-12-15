---
status: done
added: 2026-12-15
priority: low
---

# Unit test for e2e free-port helpers

`tests/e2e/support/free-port.ts` (`freePort`) and `wait-up.ts` (`waitUp`) had no unit test. Add `tests/repo/e2e-free-port.test.ts`: freePort in range and distinct while bound; waitUp resolves against a local http server and rejects with a short timeout when nothing listens.
