---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
---

# Assist call audio cue

Parent: [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md).

Give the `assistCalled` sim event an audible cue in `src/game/audio/arcade-cues.ts`: reuse the swap-like whoosh (`dash` synth), remove `assistCalled` from the `SILENT` map. Only `assistCalled` becomes audible; it stays dark in practice because the event fires only under the `yAssist` knob.

## Outcome

assistCalled plays the dash swoosh (KIND_CUES 90) and left the SILENT map. Test: src/game/audio/arcade-cues.test.ts ("Assist call cue"); fails on old main.
