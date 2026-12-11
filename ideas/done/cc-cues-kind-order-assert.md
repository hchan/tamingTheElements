---
status: done
added: 2026-12-08
sim: no
size: S
---

# CC_CUES kind-order assertions

`src/game/audio/cc-cues.test.ts` only checks CC_CUES has length 4, but the lookup is `CC_CUES[cc - 1]` (arcade-cues.ts). Assert each `CcKind` maps to its cue (daze ccDaze, iced ccIce, downed ccDown, silenced ccSilence) so a swapped entry fails. Test only.
