---
status: done
added: 2026-12-11
priority: medium
sim: no
size: S
---

# Merge precheck runs the idea-path repo tests

## Problem
Two PC-gate reds on 2026-12-11 came from merges that moved an idea without re-running tests/repo/ideas-queue.test.ts (a file in done/ still `status: idea`) and tests/repo/e2e-idea-paths.test.ts (a spec cites a moved idea path). The merge:queue ratchet table already ran ideas-links and ideas-queue for `ideas/` changes, but not the path tests, and nothing for `tests/e2e/` edits.

## Proposed fix
`RATCHET_TESTS_BY_PATH` in tools/ci/merge-queue-pure.ts: `ideas/` also runs e2e-idea-paths and docs-idea-paths; `tests/e2e/` also runs e2e-idea-paths and ideas-queue. A failure is the existing post-merge red verdict (revert).

## Test
tests/repo/merge-queue-idea-repo-tests.test.ts: a fixture diff (an idea moved to done/) selects the idea-path tests; a spec edit selects them too.

Parent: ideas/brainstorm/process-pc-gate-unit-flakes.md

Outcome 2026-12-11: shipped in a578dff47 (ratchet runs idea-path repo tests on ideas/ and tests/e2e/ diffs).
