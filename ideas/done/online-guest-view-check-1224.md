---
status: done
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

## Outcome

- Fixed: the guest's foe cooldown tray now hangs under the left bar. Test `src/game/hud/foe-tray.test.ts`.
- Added: online matches say "Tag ready in N seconds." to the local side, allowing for input delay. Test
  `src/game/scenes/arena-online-step.test.ts`.
- Fixed, both sides: an online Tag press on the update after a lockstep stall was lost, because the session drops a
  command whose tick is already stamped (`src/core/net/session.ts:233`) and Tag is sent once per press. Test
  `src/game/scenes/arena-online-step-tag.test.ts`.
- Side-1 tests added: `src/game/scenes/terrain-guest-line.test.ts`, `src/game/app/online-quick-montage.dom.test.ts`.

Seen in a real two-page browser match (PC, snapshot of 06de49ba3; full frames taken from the traces of a cancelled run,
in the worktree's gitignored `.scratch/shots/`): guest action bar and foe tray, traps and guard on both pages, spoken
trap, patch and tag lines mirrored, end card YOU WIN for the host and YOU LOSE for the guest.

Not verified in a browser: a keyboard Tag, the "Tag ready" line, and the lost-press fix. In the last PC run (before that
fix) 40 s of Digit9 presses on the guest page never tagged; the stall drop is the likely cause, not proven there.
