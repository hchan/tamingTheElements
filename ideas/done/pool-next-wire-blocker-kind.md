---
status: done
added: 2026-11-29
---
# pool:check --next prints the blocker kind

`blockerKind(text, slug)` (art | owner | relay | sim | none) exists in `tools/ci/pool-check-next.ts` (merged with pool-next-print-blocker-kind) but is not printed.

Slice (S, 2 files): in `tools/ci/pool-check.ts` `nextOutput` (about lines 182-202) append the kind to each `candidate`/`blocked` line, and extend `tests/repo/pool-next.test.ts` to pin the printed line. No sim files.

Why: a short candidate list is often misread as launchable work when the rest is art, owner or relay blocked.

Done 2026-11-29 (stale sweep): shipped in c88bd39d4.
