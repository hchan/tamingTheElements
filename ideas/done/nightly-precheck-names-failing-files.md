---
status: done
added: 2026-12-01
source: nightly-four-nights-no-pass proposal 1
sim: no
size: S
---

# Nightly: name the failing test files in the precheck not-run reason

The precheck status (`tte-gate/nightly-precheck.json`, `failing` via `failingNames` in tools/ci/nightly-precheck.ts) already names failing tests. The not-run `reason` is still the fixed string `precheck failed at <sha>; not submitted`, built at tools/ci/nightly-e2e.ts lines 148-149 (FROZEN until after the 02:00 push), so `e2e:runs` and the SLO line show no cause.

Plan: add a pure `precheckReason(sha, failing)` to tools/ci/nightly-precheck.ts (first 3 names plus `(N)` count, e.g. `precheck failed at ef42853: tests/repo/worktree-prune.test.ts (13); not submitted`), call it from nightly-e2e.ts:148-149, and keep the `precheck failed` prefix (nightly-precheck-retry.ts matches `startsWith('precheck failed')`). Test in tests/repo: reason contains the file name; fails today. Blocked-by: freeze lift.
