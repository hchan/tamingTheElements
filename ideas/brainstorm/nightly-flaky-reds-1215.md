---
status: idea
priority: medium
sim: no
added: 2026-12-15
---

# Nightly 2026-12-14 flaky reds (b6284cd): triage of 7 unrecorded reds

All 7 were flaky-on-retry in the full run at b6284cd (PC load1 about 15).

| spec | cause (from the nightly log) | state on main |
| --- | --- | --- |
| arcade-pan: far-apart fighters zoom out | camera settle poll 10 s overran on a busy PC | settle poll raised to 30 s (b44d9c77b, 56eb78fc0) |
| arcade-pan: KO punches the camera in | `camera zoom returns` poll 15 s overran | polls 30 s (eaa96c434) |
| arcade-stage-floors: water stage | 11 `net::ERR_NETWORK_CHANGED` console errors | `collectErrors` ignores that class (033784076) |
| round-result: winning a round | same ERR_NETWORK_CHANGED | same fix |
| playtest-replay: scripted playtest | `arena.stepLive` read on an arena destroyed mid-loop | guarded with `?.` (a063f0ed1) |
| cutin: lavax approved original | `waitForArena` 30 s timeout, load1 15, views never ready | open: recorded in known-red.json |
| roster24-pick: zephra under Your race | `waitForArena` 30 s timeout, same load | open: recorded in known-red.json |

## Next

- Stress the two recorded specs alone on the PC (`pnpm e2e:flake --repeat 20 --grep ...`) and decide: raise the arena-ready wait on a loaded PC or leave recorded.
- The five fixed ones were fixed after the run; repeat runs on the PC are the proof (see Verifying a red e2e fix in docs/TESTING.md).
