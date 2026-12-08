---
status: done
added: 2026-11-30
---

# rcMeaning(9) and the rc 5/9 tables disagree

Reviewer note on merge-queue-validate-json: `rcMeaning(9)` in `tools/ci/mq-wait-pure.ts` says 'conflict markers' (EXIT_MARKERS, set by the runner via `rcWithMarkers`), while `merge-queue.ts` itself returns 5 for a marker hit and EXIT_DELETED_TESTS is also 9 in `merge-queue-pure.ts`. One rc number therefore has two meanings depending on whether it comes from the runner or from `merge:queue`. Unify the exit-code table (one module, one meaning per number), then make `rcMeaning`, `WHY` in `mq-runner-pure.ts` and the uniqueness test read from it.
