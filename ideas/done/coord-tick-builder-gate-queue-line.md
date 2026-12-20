---
status: done
added: 2026-12-17
priority: medium
sim: no
---
# coord:tick prints one line of builder-branch gate state

Goal: `coord:tick` (or `coord:show`) prints `gates: N pending, M green not queued, K red (names)` by reading each builder worktree's `.scratch/resubmit.log` (`rc=` line, `failing:` lines from `gate-failing-tests.ts`). Why: on 2026-12-17 the coordinator looped over about 10 worktrees by hand every tick to find the green ones and reds; a green left unqueued costs a tick of merge throughput. Test: tests/repo case over a temp dir of fake worktrees with logs ending rc=0, rc=1, rc=75 and none. Files: tools/ci/coord-tick.ts or a new tools/ci/builder-gates-line.ts, its test, docs/REPO-MAP.md entry.

## Outcome

Shipped in commit bffc19ab2 (2026-12-17): tools/ci/builder-gates-line.ts prints `gates: N pending, M green not queued, K red (names)`, wired into tools/ci/coord-tick.ts; test tests/repo/builder-gates-line.test.ts; docs/REPO-MAP.md entry added. No OPEN slice remains.
