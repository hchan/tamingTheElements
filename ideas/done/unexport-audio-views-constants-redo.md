---
status: done
added: 2026-12-08
sim: no
size: S
---

# Unexport single-file audio/view constants

Remove `export` from LOSS_PITCH, READY_GAP_TICKS, VOICE_LEVEL, GROUND_SHADOW_BOOST, LOCOMOTION, FLAP_SPREAD, KNEE_SQUASH, FRAME_OPAQUE_KEY, TAU_IN_MS, TAU_OUT_MS, SHIMMER_REVEAL (keep declarations); each is referenced only in its own file.
