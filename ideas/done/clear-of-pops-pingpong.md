---
status: done
added: 2026-11-28
sim: no | size: S | blocked-by: arcade-hud.ts claim (shared file)
---

# clearOfPops ping-pong leaves damage numbers overlapping

Found by src/game/hud/hud-numbers.test.ts (`it.fails`, tag `KNOWN-BUG:clear-of-pops-pingpong`). Four numbers at one spot (plain 3, scaled 38, counter 8, then plain 5 after the merge window): the 4th number sits at x 640 and is pushed right of number 1, then left of the wide counter number (gap between them is about 8 px, narrower than the number), for 3 passes, ending on top of number 1 (22 px vertical overlap). This is the "3, 38, 8 overlap" blob from qa-r39 item 3 for the HUD numbers.

Fix: in `clearOfPops` (src/game/hud/arcade-hud.ts), after the passes, if the number still overlaps an obstacle, lift it above the highest overlapping obstacle (like the existing no-room fallback). Then flip the `it.fails` to `it`. Needs the arcade-hud.ts claim.

Progress 2026-11-28: fixed (lift-above pass after the 3 passes in clearOfPops); it.fails flipped to it; src/game/hud 482 tests green.

Verified on main 2026-11-29: lift-above pass present in clearOfPops (src/game/hud/arcade-hud.ts); hud-numbers.test.ts multi-hit no-overlap test is a plain `it`. No new change; idea closed.
