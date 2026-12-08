---
status: done
added: 2026-11-27
---

# Wall hold: ouroth, vortigal, pax, echo still overlap

MEASUREMENT (v121 wall-pin probe, level 4, 16 seeds): after the allowance, ouroth's median wall gap did not move (141 -> 141) and its drawn overlap stays 86% (84.6 -> 86.1), so the hold is not what limits it; a bigger extra alone is unproven. Find the cause. Vortigal is unchanged (overlapAtWall48 34.3 -> 34.6, gap P50 101 -> 101). Pax and echo overlapAtWall48 are still 9.3 and 6.0 (from 17.7 and 19.5).

Next: trace which command path moves these heroes into the wall gap (approach, dash, attack step) and whether it bypasses `wallHold`.

## Findings (2026-11-29, wall-hold-ouroth-vortigal-pax-echo)

Sim-blocked: yes for any fix (every hook point is in src/core; the night is NOT PUSHED).

MEASUREMENT (`pnpm ai:wallpin --p1 idle --p1races fiara --p2races ouroth,vortigal,pax,echo --seeds 8`, level 4, SIM_VERSION as of main): the probe now prints `OVERLAP-CMD <hero> <class>=<ticks>`, the AI command class on ticks where the boxes overlap within 48 px of a wall. Result: ouroth none=6902 super=6; vortigal none=1399 super=1; pax none=778 super=22; echo none=162. So the dash/guard/super/charge/trap bypass in `wallHoldStep` (arcade-movement.ts:54-60) explains under 3% of overlap ticks: the command path is NOT bypassing `wallHold` by those bits.

Remaining hypotheses, in order, with the exact hook points (all src/core):
1. Stalemate escape: `wallHoldStep` returns `cmd` once `view.tick - mem[Mem.hpChangeAt] >= ARCADE_AI_STALE_TICKS`. Probe maxStuck is 23 s for ouroth and vortigal (idle foe, no damage), so the hold is likely off for most of those runs. Check by logging that predicate on overlap ticks.
2. Stun/frozen gate: `a.selfStun !== 0` / frozen returns `cmd` (same function).
3. Order: `runStep` and `hazard` wrap `wallHoldStep` in `arcade.ts` line 123 and can re-add a walking bit after it.
4. Game-side push, not a command: knockback or a hero's own motion (ouroth is wide) moving the box into overlap with no walking bit.
Next slice: add the stale/stun predicate to the probe tally (needs `Mem` access or an exported predicate from src/core, sim-neutral but in src/core, so after the night is pushed).
