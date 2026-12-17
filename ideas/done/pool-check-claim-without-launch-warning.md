---
status: done
added: 2026-12-17
sim: no
priority: low
---
# pool:check says when a claim has no running builder

Goal: `pool:check` and `--next` mark a claim older than 10 minutes with no matching builder as "claimed, not launched", instead of exit 12 with only the holder name. Why: 2026-12-17 the sim-slot claim for mvc-dash-roll-cancel was recorded while load held the launch back, and pax-2v2-hot-dot-retune read as held by a builder that did not exist. Test: tests/repo case with a stale claim file. Files: tools/ci/pool-check.ts (claimed by pool-check-launchable-for-merged-idea; serialise).

Result (2026-12-17): fixed on main by 559ba93f2, pinned by tests/repo/pool-check-stale-claim.test.ts
