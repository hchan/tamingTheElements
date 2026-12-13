---
status: done
added: 2026-12-13
priority: low
---

# online:measure accepts unbounded --ticks

`pnpm online:measure --ticks 99999999999999999999` hung (verified: no exit in 10 s). Fixed: integer flags must be safe integers, `--ticks` must be 1..`MAX_TICKS` (1,000,000, exported from tools/online-measure.ts; `--ticks 0` is rejected). Tests in tests/repo/online-measure-args.test.ts.
