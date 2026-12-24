---
status: done
added: 2026-12-24
priority: medium
class: bug
Sim: no
---
# Help says only what the game does

Earlier checks of Training, Settings, Challenges and World Tour found screens saying things the game does not do. Do the same for
Help (keys, pad buttons, costs, cooldowns, durations, counts, names, links), and make the bonus result card say when a result
could not be saved.


## Outcome (2026-12-24)

Thirteen wrong claims found on Help and the Guide, all fixed on the screen side, each with a test seen failing first. No sim change.

- Gamepad table: Snag was shown on Y (that button is Trap in every match; Snag is the hero's Attack or Second attack), Dash and Trap
  carried false shared-button notes, Tag 2 named a button that dashes, Bench Heal named a button most pads lack. The line under the
  action bar now follows a rebind. Tests: `src/game/app/help-controls-truth.test.ts`, `src/ui/screens/help-controls.test.ts`,
  `src/ui/screens/help-controls-more.test.ts`, `src/ui/screens/help-static-copy.test.ts`.
- Picker steps named an x button, a drag and a second pick on a tile, none of which work. Tests: `src/ui/screens/help-guide.test.ts`,
  `src/ui/screens/help.dom.test.ts`.
- Air and Eternal Void shapes, and "gale" for the sky the badge calls WIND. Test: `src/game/app/help-guide-truth.test.ts`.
- Delayed Hyper card described assists (off). Test: `src/ui/screens/guide-data.test.ts`.
- "Every fighter has these" over moves some heroes lack. Test: `src/ui/screens/guide.dom.test.ts`.
- Quake step promised landings; only a dash ending sets it off. Test: `src/game/app/gem-guide-info.test.ts`.
- Bonus result card: a refused save showed the new medal over the old totals; it now says the medal could not be saved and labels
  the totals as the saved ones. Tests: `src/game/app/bonus-stage-view.dom.test.ts`, `src/game/app/bonus-stage-store.test.ts`.

Browser: a temporary spec (not committed) opened Help, the Guide abilities and the bonus card with a refusing store at 1280x720 on
the PC. Not shown in a browser: a rebound pad, the Quake line.
Screenshots (not committed): .scratch/shots/help-controls.png, .scratch/shots/help-lessons.png, .scratch/shots/help-picker.png, .scratch/shots/help-arena.png, .scratch/shots/guide-abilities.png, .scratch/shots/bonus-unsaved.png.

Seen, not changed:
- Settings labels the pad's Y row "Snag", but in a match it sends Trap: a Settings or game gap.
- Pad players in 3v3 cannot tag the third hero until a knockout (no pad button for Tag 2).
- Super lesson "late on, hold 3" is terse; Cleanse "Ready in 10 s" is right but typed by hand.
- "Player 1 keys follow your Key Bindings" omits that two-player takes P1 keys that Player 2 uses.
- The Online line does not mention Find an opponent. The Wiki's Back goes to the main menu, not Help.
