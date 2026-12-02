---
status: done
added: 2026-12-01
---

# merge:queue lets a branch that fixes its own idea merge with the idea still in brainstorm

Evidence: merge a0a929c38 (`pool-queue-depth-test-hermetic`). Its branch commit 0e15d89de added `ideas/brainstorm/pool-queue-depth-test-hermetic.md` and the test fix together, never ran `idea:move ... done`, so main carried a brainstorm idea for finished work. Only `pool:check --next` noticed (tools/ci/pool-check.ts, "merged but idea not moved to done", informational), after the merge.

- Goal: `merge:queue` (pre-merge check) fails or warns loudly when the branch adds or touches `ideas/brainstorm/<slug>.md` while its merge subject names `<slug>` as the WP id (`Merge <what> (<slug>)`), i.e. the idea is being merged as already built.
- Test: a repo test or merge-queue unit test with a fixture branch that adds a brainstorm idea named in its subject; fails without the check.
- Acceptance: the a0a929c38 shape is refused; a branch that only files a new idea (subject names a different WP id) still merges.
- sim: no, size: S. Files: tools/ci (merge-queue pre-check), one test.
