---
status: done
added: 2026-12-16
sim: no
priority: high
---

# Update the skip-mode ratchet test for the e2e scan and src-test depcruise steps

Goal: tests/repo/merge-queue-skip-ideas-ratchet.test.ts asserted that a tests/e2e change stays typecheck only, but 5f102155b (red-main-touched-specs-online-result-1216) deliberately added the E2E_SCAN_TESTS vitest step, and af91dc468 added depcruise for src test files. The stale expectation was red on main (found by unused-exports-prune-tools-1216).

Fix: "other paths" now use src and tools paths; two new cases pin the e2e scan step (typecheck then vitest of E2E_SCAN_TESTS) and the depcruise step for a changed src test file. Test-only.

Test: vitest repo project, merge-queue-skip-ideas-ratchet (5 tests pass), typecheck, depcruise, eslint.
