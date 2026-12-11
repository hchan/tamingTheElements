---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# pc-job sortSpecArgs: boolean flag swallows the next spec

## Problem

`sortSpecArgs` (tools/ci/pc-job.ts) treats any option without `=` as taking the next non-dash token as its value, so
`['--headed','b.spec.ts','a.spec.ts']` leaves b unsorted and the same spec set gives a different job key by input order.

## Fix

A token ending in `.spec.ts` is positional even right after a flag; `--grep foo` still consumes `foo`. Test:
tests/repo/pc-job-sort-spec-args.test.ts.
