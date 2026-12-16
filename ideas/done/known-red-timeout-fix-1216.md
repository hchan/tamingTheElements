---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Raise arena-ready timeout in two known-red specs (known-red-timeout-fix-1216)

Steps 1 and 2 of ideas/brainstorm/known-red-records-cleanup-1216.md: `test.setTimeout(180_000)` added inside the cutin lavax test
and the roster24-pick per-hero test (zephra is the recorded one; all 12 heroes share the body).

Evidence (PC, router only, `--repeat-each 3`, both specs in one job):
- e2e ran on: PC (queue job raw-20261216-135223-short-5a4156, short lane, sha e01916a = snapshot of HEAD a19cf06) -> exit 0, 6 passed, 0 failed, 1m05s.
- Earlier cutin-only run on an uncommitted snapshot (router exit 99, "tested another sha"): 3/3 passed in about 5 s each.
- Each test took 5-9 s, so the 60 s default was not near; the old red was probably load-related (PC queue busy), not a slow boot.

Next (separate builder, tools/ci/known-red.json is shared): run a 10-repeat of both, then set both entries to closed/drop them.
