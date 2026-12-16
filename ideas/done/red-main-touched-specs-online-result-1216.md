---
status: done
added: 2026-12-16
priority: high
size: S
---
# Red main: touched-specs noE2e check, online-result.spec.ts comment (1216)

Cause: the quickmenu-click-flake-1216 merge added a comment naming tests/repo to tests/e2e/online-result.spec.ts, so tests/repo/touched-specs.test.ts ("noE2e directories are not used by any e2e spec") failed on the PC gate (job raw-20261216-150440-unit-282d96, sha 85a6af0).

Fix 1: the comment was already reworded on main (44432eacd, touched-specs-online-result-comment-fix-1216); `git grep -n 'tests/repo' tests/e2e` shows only two helper comments under tests/e2e/support, not specs.

Why it recurred (second time after status-ring, 0a4b65a08): the optimistic cheap check already maps tests/e2e/ to E2E_SCAN_TESTS, but the no-laptop-gates `skip` mode of `postMergeSteps` ran only ideas/ and docs/ ratchets. Fix 2: skip mode now also runs E2E_SCAN_TESTS when tests/e2e/ changes (about 2 s). Test: tests/repo/merge-queue-skip-mode-e2e-scan.test.ts (failed without the change).
