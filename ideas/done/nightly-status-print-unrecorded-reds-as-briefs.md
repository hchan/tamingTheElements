---
status: done
added: 2026-11-29
size: S
---

# nightly:status prints each unrecorded red as a ready S brief

`pnpm nightly:status` lists reds but the coordinator has to write each brief by hand (spec file, rerun command, banned-word and viewport hints). Print one line per unrecorded red: spec file, title, the exact `pnpm e2e -- <spec>` rerun, and the commit that touched it since. Test in tests/repo/nightly-status.test.ts.
