---
status: done
priority: high
added: 2026-12-13
---

# no-low-test-timeouts flagged spawn timeouts

The scanner's OVERRIDE regex matched `{ timeout: N }` option objects on spawnSync/execFileSync/execSync calls (added by the spawn-timeout slices) as per-test timeouts. A spawn timeout bounds the child process, and tests/repo/spawn-timeout-guard.test.ts requires it below the test timeout.

Fix: `lowOverrides` skips a `{ timeout: N }` match when the line has a spawn/exec call. The multi-line `}, N);` form and it()/test() option objects stay flagged. Unit cases added in the same test file.
