---
status: in-progress
added: 2026-12-24
priority: medium
sim: no
size: S
class: bug
---

# online-guest-view-check-1224

`online-own-side-view-1224` made the online guest (side 1) see and hear their own side, but its browser spec ran before the
last commit. Audit every local-side cue, make sure each has a side-1 test, look at a real two-page match, fix what is wrong.

Found by the audit: the foe cooldown tray sits under the right bar for both sides, so the guest reads the foe's cooldowns
under its own bar (`src/game/hud/foe-tray.ts`).

Test: `src/game/hud/foe-tray.test.ts` (failing first), plus side-1 cases for the terrain patch line and the match-end montage.

Acceptance: the guest's tray hangs under the left bar; side 0 is unchanged; screenshots of both pages agree with that.
