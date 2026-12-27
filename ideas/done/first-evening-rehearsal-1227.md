---
status: done
added: 2026-12-27
priority: high
class: bug
---
# Rehearse the owner's first evening: World Tour, a 3v3 and an Online match

Play the path as a first-time player before the owner does: World Tour from a fresh browser with no save, a 3v3 in Versus
against the computer, then an Online match. Real-time play with real clicks and key presses, pictures of every new screen.
Find what is broken, confusing, cut off or stuck, fix the small faults with a failing test, and record the rest.

## Outcome

Rehearsed on the PC with a temporary picture spec (removed), 1280x720 and 1920x1080, against the in-repo relay only.
Three small faults fixed, each with a test that failed first:

- Versus pick badges read "ou 1" on six-column tiles at 1280x720: `tests/repo/picker-min-text-css.test.ts` (seen fixed in the real game).
- The arena hint "Starts here, then follows the Weather." did not say what it was about: `src/ui/screens/arcade-versus-form.dom.test.ts`
  (seen in the real game).
- A player already hosting online was told "Host one and wait here.": `src/game/app/online-lobby.dom.test.ts` (DOM test only, not
  photographed after the fix).

Recorded, not changed:

- Versus result at 720p: the winner portrait is 72 px (`src/ui/styles/match-end.css` around line 340) while the loser's fall art is up to
  220 px (`src/game/fx/ko-collapse.ts:97`), for heroes without a victory still. It reads as if the loser won.
- World Tour defeat and resume cards (`src/ui/screens/tour.ts:57`, `src/game/app/tour-cards.ts:143`) are bare left-aligned text over the
  hero backdrop, unlike the stage card.
- 3v3 pick at 1280x720: the third hero card and its assist button are below the fold ("More below" shows).
- A water stage can say "Morning: the air hour (scenery only)" (`src/game/app/tour-hour.ts:25`).
- Online: hosting and joining sit behind "Show open games".

Not rehearsed: online rematch and one side leaving (the rehearsal's 5 s match ended before the menu could be used; `tests/e2e/online-result.spec.ts`
and `tests/e2e/online-quick.spec.ts` cover those paths and were not run here), a lost Versus result and "Change fighters".

## Files

- src/ui/styles/picker-min-text.css
- tests/repo/picker-min-text-css.test.ts
- src/ui/screens/arcade-versus.ts
- src/ui/screens/arcade-versus-form.dom.test.ts
- src/game/app/online-lobby-view.ts
- src/game/app/online-lobby.dom.test.ts
