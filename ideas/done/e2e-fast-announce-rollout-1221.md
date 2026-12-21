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

Added `fastAnnounce` to the Arcade entry URL (`&ff=arcade,fastAnnounce#arcade`) in arcade-charge, arcade-defence, arcade-terrain and
round-result. Reverted a11y-trap: with the flag it failed on the PC on both attempts (job raw-20261221-120128-short-7500bb; the
"placed" line is replaced by the "armed" line before the poll sees it, so that spec relies on the slow gap). Left alone:
board-contest-card (asserts the queued-line gap), a11y-features (enters via startBattle, no flag hook), keyboard (one line),
board-move-to-fight (one line), arcade-rounds and arcade-blast-blocked-shot (skipped by brief).

Measured on the PC, 3 specs together (arcade-terrain, arcade-charge, round-result; 8 tests, sum of per-test times):
- before (sha 3e08c42): 93.6 s (wall 107 s). e2e ran on: PC (queue job raw-20261221-114954-short-08c61e, short lane, sha 3e08c42 = snapshot of HEAD 0078ada, 2026-12-21T03:52-08:00) -> exit 0
- after 1 (sha ca19113): 63.9 s (wall 76 s). e2e ran on: PC (queue job raw-20261221-115630-short-13ca6e, short lane, sha ca19113 = snapshot of HEAD f4d619c, 2026-12-21T03:57-08:00) -> exit 0
- after 2 (sha 1d0b91f, a new commit so not a replay; `--fresh` does not exist on main yet): 61.1 s (wall 68 s). e2e ran on: PC (queue job raw-20261221-115813-short-a84899, short lane, sha 1d0b91f = snapshot of HEAD 2a10c27, 2026-12-21T04:01-08:00) -> exit 0
Biggest wins: arcade-terrain Arcade test 12.0 to 5.7 s, arcade-charge 4 tests 45.8 to 28 s. arcade-defence passed on the PC (5 of 5, job
raw-20261221-120128-short-7500bb) but was not timed before the change.
