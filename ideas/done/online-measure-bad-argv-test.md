---
status: done
added: 2026-12-15
priority: low
---

# online-measure bad argv test

Goal: a repo test that bad or missing argv to `tools/online-measure.ts` `main()` returns nonzero without a match or network, and `MAX_TICKS` is pinned.

Finding: already covered by `tests/repo/online-measure-args.test.ts` (unknown profile, bad --ticks/--seed, over `MAX_TICKS`, inherited keys, unknown flag, percent ranges; all expect exit 2 with `measureMatch` never reached). No change made.
