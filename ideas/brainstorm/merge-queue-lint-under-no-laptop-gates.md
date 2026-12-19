---
status: idea
added: 2026-12-18
sim: no
size: S
priority: high
---

# merge:queue skips eslint of changed files under no-laptop-gates

With the no-laptop-gates switch on, `tools/ci/merge-queue.ts` runs only `tsc -b` (mq-runner.log, merge of game-scenes-mutation-1218v: "typecheck only (no-laptop-gates) pass"). Two 1218l/1218v mutation-audit merges therefore landed 9 eslint errors, the PC gate:commit on 4b45436 went red on lint and froze main for hours before a push deadline.

Fix: keep `eslint` of the changed lintable files (already built by `merge-queue-pure.ts:131-135`) in the no-laptop-gates step list; it costs seconds. A red resets main like other cheap-check reds. Test: a pure test that the no-laptop-gates step list contains the eslint step when lintable files changed.
