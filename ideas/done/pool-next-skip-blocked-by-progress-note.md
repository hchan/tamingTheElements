---
status: done
added: 2026-12-01
---

# pool:check --next should honour a "Blocked:" line in Progress notes

sim: no | size: S

`pool:check --next` listed [bench-support-hud-feed](../in-progress/bench-support-hud-feed.md) as a small candidate although it was blocked (free-text `blocked-by` plus a Progress note saying "still blocked"); a launched builder returned a no-op.

Proposal: `--next` and `--claim` skip an idea when either (a) its `blocked-by` front matter names an idea not done on main (already works for slug values; free text stays blocked only for `--claim`, so make `--next` agree), or (b) its last `## Progress` section has a line starting `Blocked:` (the builder's no-op note), until a later Progress section removes it. Print it as `blocked-by <slug>: <reason>`.

Tests: a repo test with an idea fixture carrying a `Blocked:` Progress line and one with a free-text `blocked-by`; both must be absent from the candidate lines and present in the blocked-by lines.

Touches `tools/ci/pool-check.ts` (and `pool-check-deps.ts`), which other builders hold: build it after they merge.
