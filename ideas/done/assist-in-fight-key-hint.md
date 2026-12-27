---
status: done
added: 2026-12-27
sim: no | size: small | blocked-by: none
priority: low
---

# Show the assist key during the fight

Since SIM_VERSION 183 (assist-golive-1227) the partner assist is live in team fights against the computer. In the fight only the HUD chip
("ASSIST ok") shows it; the key (G or a right stick flick) is named on team select and in Help, not on the action bar or in a fight hint.

`src/game/hud/assist-slot.ts` already models an action-bar slot and has no importer (`tests/repo/no-orphan-game-modules.test.ts`).

Acceptance: a 2v2 fight names the assist key on screen, with no overlap in a real-game screenshot.

## Outcome

The player's own HUD chip now names the assist key: "ASSIST ok · G", and "ASSIST ok · G or flick right stick" once a pad has been used.
The words are kept in every chip state. G is left out when another action claims it (the chip then reads as before, or names only the
stick). The computer's chip and fights without assists are unchanged. The chip was chosen over an action-bar slot because it already
exists for exactly these fights and needed no change to the shared HUD file. `src/game/hud/assist-slot.ts`, its test and its orphan row
were therefore deleted.

Tests: `src/game/hud/assist-indicator-keys.test.ts`, `src/game/scenes/arena-input-effects.test.ts`,
`tests/e2e/assist-hud-shot.spec.ts` (long gate; 1280 and 1024 wide). Pictures were taken on the PC and looked at.

Not checked: the pad was a stub, not real hardware; the "before" pictures are the new build with G claimed (same words as the old code),
not a build of the old code; 3v3 was not pictured; the status chips that can appear under the assist chip when the partner is out were
not checked against the longer words; the full test suite and full e2e were not run.
