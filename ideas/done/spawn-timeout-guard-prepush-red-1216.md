---
status: done
added: 2026-12-16
sim: no
priority: high
---

# spawn-timeout-guard pre-push red

Cause: f5c8ab2d8 set a 300_000 spawn timeout in tests/repo/pre-push-hook.test.ts, above the 240_000 global test timeout the guard requires; fixed by using 230_000.
