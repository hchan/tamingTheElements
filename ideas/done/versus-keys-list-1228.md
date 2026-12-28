---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: visual
---
# The list of both players' keys no longer covers a hero when a local two-player fight starts

## Goal

At 1280x720 the key list (`#arcadeKeysHint`, first 8 s after FIGHT!) lies over Player 1's hero. Both players should see their heroes and still be able to read their keys.

## Acceptance

- At 1280x720, 1600x900 and 1920x1080, with and without the first-fight card, the list covers neither hero at their start spots, the partner portraits, the day-phase line, nor either action bar.
- Text stays at least 11px at every Display Size; hidden at 1100px wide or less, as now.
- Before and after pictures from the real game.

## Outcome

The list now stands in one place, 25% down the picture and across its whole width: under the top HUD and the day-phase line, above the heroes' heads. The card rule that used to move it is gone. In tall landscape windows up to 900px of picture width the first-fight card is compact, because the full card hid the list there.

Tests: `src/game/app/arcade-keys-hint-layout.dom.test.ts` and `src/game/app/arcade-versus-hint-mount.dom.test.ts` (failed first); `tests/e2e/arcade-local.spec.ts` (long gate, 4 of 4 passed on the PC) now also checks both heroes and the day-phase line.

Measured on the PC, with and without the card, no overlap: 1280x720, 1600x900, 1920x1080 at full size; 1280x720, 1280x1024, 1200x1000 at Smallest. Pictures: `docs/qa/versus-keys-list-1228-before-1280x720.png`, `docs/qa/versus-keys-list-1228-after-1280x720.png`.

Unproven: only the start spots and one hero line-up were measured; longer rebound key text was not. By calculation, in a picture under about 370px tall the list could touch a hero of the tallest allowed height. Not changed here: the first-fight card itself still lies over the lower part of the heroes in some windows (1600x900, small tall ones).

## Files

- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/arcade-keys-hint-layout.dom.test.ts`
- `src/game/app/arcade-versus-hint-mount.dom.test.ts`
- `src/ui/styles/main/10-help-first-run.css`
- `tests/e2e/arcade-local.spec.ts`
- `docs/qa/versus-keys-list-1228-before-1280x720.png`
- `docs/qa/versus-keys-list-1228-after-1280x720.png`

## Progress

- Found while checking the tips card pictures (tips-card-small-windows-1228).
