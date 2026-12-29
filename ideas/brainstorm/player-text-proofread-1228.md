---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Player text shows internal words and one mixed spelling.

A proofread of the player-visible and spoken text not checked before found: the online setup rejection shows handshake field
names (such as `simVersion` or `seed`), the replay viewer and the input display say "tick", and one spoken element line says
"armor" where the rest of the game writes "armour".

## Files

- `src/game/app/online-quick-model.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/input-display.ts`
- `src/game/a11y/announcer.ts`
