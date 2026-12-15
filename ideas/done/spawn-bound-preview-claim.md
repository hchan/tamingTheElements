---
status: done
added: 2026-12-15
sim: no
size: S
priority: medium
---

# Bound spawn timeouts in preview-server and claim-lock tests

Add `timeout:` to the 3 spawns in tests/repo/e2e-preview-server.test.ts and the spawn in pool-claim-lock.test.ts; drop both from ASYNC_OFFENDERS in spawn-timeout-guard.test.ts.
