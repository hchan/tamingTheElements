---
status: done
added: 2026-12-01
sim: no
size: M
---

# pc:greens command

`pnpm pc:greens [--n 24] [--json]` lists the last N green gate runs (newest first) from the run ledger `pc-runs.jsonl`, read-only: sha, subject, started (summed stage seconds of the fetched gate-summary.json, else the runId UTC stamp, marked approximate), completed, duration, machine, commits behind main, nightly flag. JSON adds `missedHours` (daytime 07:00-22:00 local hour slots with no verdict) and `newestAgeH`. `greensFrom` and `newestGreen` are pure exports in tools/ci/pc-greens.ts for reuse by the nightly job.
