---
status: done
added: 2026-12-16
sim: no
priority: high
---

# Pre-push hook test timeouts raised (PC gate red, flake)

Goal: stop `tests/repo/pre-push-hook.test.ts` ("honours git -C and cd to the project") failing under heavy load.

Cause: the PC gate run raw-20261216-152757-unit-5a1213 on 090a33f failed only this test with exit 143 (SIGTERM) after 557 s; it passes 3 of 3 on the Mac (47 tests, about 15 s each run). The spawnSync timeouts (60 s and 120 s) were too tight when the PC was saturated, and that one red froze main merges.

Fix: spawnSync timeouts raised to 180 s (parse and CLI checks) and 300 s (hook run). Test-only; none is a per-test timeout, so no-low-test-timeouts stays green.

Test: vitest repo project, pre-push-hook and no-low-test-timeouts (50 tests pass).
