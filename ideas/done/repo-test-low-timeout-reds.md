---
status: done
added: 2026-12-13
priority: high
---

# Repo tests: remove low per-test timeouts

`key-fx-plate-args.test.ts` and `worktree-prune-cli.test.ts` set a 60000 ms per-test timeout below the global `TEST_TIMEOUT_MS`, failing `no-low-test-timeouts` and `test-timeout-floor`. Removed the overrides so the global applies.
