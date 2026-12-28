---
status: done
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Tag and ASSIST look ready only when the fight will accept them

## Goal

What a player reads during a fight should match the fight. Computer-against-computer fights showed Tag and ASSIST shown as
ready while the sim refuses them (an assist is running, the hero is stunned, the round is not in play, the partner is down).

## Files

- `src/game/hud/action-bar.ts`
- `src/game/hud/tag-view.ts`
- `src/game/hud/tag-view-draw.ts`
- `src/game/hud/tag-view.test.ts`
- `src/game/hud/hud-portraits.ts`
- `src/game/hud/assist-indicator.ts`
- `src/game/scenes/Hud.ts`
- `src/game/hud/tag-fx.ts`
- `src/game/hud/fight-display-true.test.ts`
- `src/game/hud/assist-indicator-more.test.ts`
- `src/game/hud/tag-call-orbs.test.ts`
- `src/game/app/replay-viewer-after-update.dom.test.ts`
- `ideas/done/old-replays-after-update-1228.md`

## Acceptance

- In whole fights the Tag box, the Tag pill, the bench frame and the ASSIST chip never look ready when the sim would refuse for
  one of those reasons.
- A test fails on the old code and passes with the fix.

## Outcome

Test `src/game/hud/fight-display-true.test.ts` plays two whole team fights and checks every tick. On the old code it failed
four ways. While the round was not in play or the hero was stunned, the Tag pill and bench frame were still gold. While an
assist ran, those and the Tag box looked ready. With the partner knocked out, the chip still read `ASSIST ok` or counted down.
Now the Tag box reads ASSIST during an assist, the pill and frame stay unlit while a tag is refused, and the chip reads
NO ASSIST. The looks changes have not had a real-game screenshot.

Seen and left alone: an ability box reads ready while its own shot is in flight at the active limit (the view gives no count),
Dash and Charge read ready while rooted by Snag, and the chip can read `ASSIST ok` while the caller is briefly not free.
