---
status: done
added: 2026-12-24
priority: medium
Sim: no
---

# check:pc runs the same guards as mq-add; e2e router accepts --workers=N

A branch passed `check:pc` and was then refused by `mq-add` (exit 85) because a changed stylesheet has its own repo test
(`tests/repo/online-screen-css.test.ts`) that only mq-add picked. Make `check:pc` run the guard set mq-add runs, through the
same selection functions. Also: the e2e router silently drops `--workers=3` (only `--workers 3` is read).

## Outcome

- `check:pc` now runs `queueGuards` (`tools/ci/check-pc-scan-tests.ts`): `mappedGuards` (exported from
  `tools/ci/guards-for-files.ts`, the CLI mq-add spawns) plus `guardList` (imported from `mq-add-guards-precheck-pure.ts`).
  A docs-only diff still submits no PC job and runs those guards on the Mac. Test: `tests/repo/check-pc-queue-guards.test.ts`.
- The router reads every value flag of its own as `--flag value` and `--flag=value`, and `-j N` / `-jN` as `--workers`.
  Test: `tests/repo/e2e-route-equals-flags.test.ts`.
- Cost, counted over the 57 non-docs merges among the last 60 before 750ee698e: explicit repo test files per `check:pc` go
  from median 76 (p90 208, max 208) to median 88 (p90 224, max 257); extra median 9, p90 31, max 49. Run time not measured.
