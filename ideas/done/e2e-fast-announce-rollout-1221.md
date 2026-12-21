---
status: done
added: 2026-12-21
priority: high
---

# Roll `?ff=fastAnnounce` out to the e2e specs that wait on live-region lines (e2e-fast-announce-rollout-1221)

The Announcer spaces polite lines 1.5 s apart in real time; arcade-weather.spec.ts went from 56.8 s to about 47 s on the PC by adding
`fastAnnounce` to its entry URL. Add the flag to the other specs whose time is bounded by waiting on 2 or more successive announcer
lines (a11y-trap, arcade-charge, arcade-defence, arcade-terrain, round-result), never where a spec asserts the gap itself
(board-contest-card). Measure 3 specs before and after on the PC; revert any spec that is not faster.

## Outcome

Open.
