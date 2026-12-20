---
status: done
priority: high
added: 2026-12-20
---

# pool-done stale detection also counts in-progress as reopened

`branchDoneIsStale` (tools/ci/pool-done.ts) only treated a branch's inherited `ideas/done/<slug>.md` as stale when main had the idea back in `ideas/brainstorm`. Ideas the 2026-12-17 triage moved to `ideas/in-progress` (about 25 on branch architecture-weather-effects-live) made `pool:check` return exit 10. It now counts `ideas/in-progress/<slug>.md` on main as reopened too.

## Outcome

Fixed in tools/ci/pool-done.ts. Test: `tests/repo/pool-done-duplicate-real-git.test.ts` ("a reopened idea that main moved back to ideas/in-progress is stale too"), which fails on the old code. `pool:check turn-flip-shots-owed` goes from exit 10 to 0.
