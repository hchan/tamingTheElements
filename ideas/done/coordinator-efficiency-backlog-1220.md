---
status: done
added: 2026-12-20
priority: medium
---

# Coordinator efficiency backlog (from the per-tick efficiency lines, 2026-12-20)

Owner 2026-12-20: efficiency lines must be built or filed, not only reported. Two are already built
(`tick-output-quiet-1220`: quiet `pc:gate tick` and one-line mq drops; `mq-add-router-guards-1220`: mq-add refuses
test-deleting rows without a "delete" subject, prints the ran-on line, router refuses dirty branch-proof runs).
Still open, each a small slice (top item first):

- PC router: let short-lane checks run beside a full gate (five builder checks sat queued behind one lane on 2026-12-20 while Mac load1 was 12; builders idled up to 39 min). Builders should get "queued behind N" at once and end, with the coordinator watching the job.

- `coord:tick` prints the important-tier measured minutes against the 15-30 min target and the 4-worker vs 1-worker result.
- `coord:tick` prints each builder's pending PC job id and queue position (today four scratch logs are grepped).
- Short-lane wait behind a full run and PC load per lane in the tick; a router change so short jobs run beside a full run.
- Auto-queue a branch the moment its `check:pc` `ran on:` line is green (needs the idea claim and review gate).
- `mq-add`: queue position in minutes and a `--front` flag; warn on foreign merge commits (the transient-merge trap).
- `mq-runner`: re-merge main into a row just before its turn (kills rc=8/rc=9 staleness drops); keep a named ref for a reverted merge.
- `e2e-expect-count --write` refuses when the tree is behind main.
- `tools/ci/e2e-durations.json` re-stamps automatically after a full run (stale since 2026-12-02).
- Builders `git merge main` before the first `check:builder` (a stale base cost a whole attempt).
- Run `slo:check` inside the coordinator tick so the Stop hook never has to ask.
- Fix the `AHEAD_NEXT` wording in `tools/ci/slo-ahead.ts`.
