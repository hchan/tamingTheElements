---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Player text no longer shows internal words or mixes armor with armour.

A proofread of the player-visible and spoken text not checked before found: the online setup rejection shows handshake field
names (such as `simVersion` or `seed`), the replay viewer and the input display say "tick", and one spoken element line says
"armor" where the rest of the game writes "armour".

## Files

- `src/game/app/online-quick-model.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/input-display.ts`
- `src/game/a11y/announcer.ts`

## Outcome

Corrected (old -> new), with tests that failed on the old text:

- Online setup rejection: `The two games do not match (flags).` (also `seed`, `roster`, `malformed` and the other field names, or `unknown`) -> `The two games do not match. Reload the page and try again.` Test `src/game/app/online-quick-model.test.ts`.
- Replay viewer progress: `tick 5 / 100 (0:00 / 0:02)` -> `frame 5 / 100 (0:00 / 0:02)`. Tests `src/game/app/replay-viewer.test.ts`, `src/game/app/replay-viewer.dom.test.ts`.
- Replay viewer Recent buttons: `#1 (40 ticks)` -> `#1 (40 frames)`, singular `1 frame`. Tests `src/game/app/replay-viewer-recent.dom.test.ts`, `src/game/app/replay-viewer-after-update.dom.test.ts`.
- Input display spoken rows: `right, attack, 2 ticks` -> `right, attack, 2 frames`. Test `src/game/app/input-display.test.ts`.
- Spoken Stoneskin line: `armor up` -> `armour up`. Test `src/game/a11y/a11y.test.ts`.

No browser spec used the old words.
