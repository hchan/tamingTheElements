---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Action bar frames follow the system's high contrast setting during a fight

With no saved choice, the game follows the system setting live. Turned on during a fight, the health bars and chips changed
but the action bar kept its normal slot frames until the next fight.

## Files

- `src/game/hud/action-bar-slot-art.ts`
- `src/game/hud/action-bar-view.ts`
- `src/game/hud/action-bar-view.test.ts`

## Outcome

The bar re-reads high contrast with Reduce motion (every 30 frames). Test: `src/game/hud/action-bar-view.test.ts`, seen
failing before the fix. Screenshot: `docs/qa/high-contrast-bar-frames-live-1229.png` (PC browser run, frames heavier after the setting came on; the router flagged the tested snapshot sha as differing from HEAD, so it is a picture, not a gate proof).
