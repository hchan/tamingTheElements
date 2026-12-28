---
status: idea
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Show only tag and assist readiness that the fight will accept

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

## Acceptance

- In whole fights the Tag box, the Tag pill, the bench frame and the ASSIST chip never look ready when the sim would refuse for
  one of those reasons.
- A test fails on the old code and passes with the fix.
