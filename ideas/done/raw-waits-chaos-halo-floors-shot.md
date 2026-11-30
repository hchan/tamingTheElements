---
status: done
added: 2026-11-28
---

# e2e-raw-waits ratchet red on main: chaos-halo-floors-shot.spec.ts

`tests/repo/e2e-raw-waits.test.ts` fails on main c4cabb088: `chaos-halo-floors-shot.spec.ts: waitForFunction 1 > allowed 0`. Migrate that wait to `waitFor` from tests/e2e/support/wait.ts. Found while hardening tour-tile-name-size.

Resolved: on main 765bdf96d the spec already uses waitForArena; ratchet test passes and the fixture has no entry for it.
