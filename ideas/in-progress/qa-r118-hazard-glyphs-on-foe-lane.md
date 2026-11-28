---
status: in-progress
added: 2026-11-27
---

# QA r118 item 4: lingering hazard glyphs sit on the foe's lane

Minor leftover from qa-r118-findings. The projectile burst no longer hides the target (checked), but in `2v2-tagA10.png` the lingering hazard glyphs sit on the foe's lane after the hit and obscure it. Check whether the hazard fade ends before the next lane use, and whether the glyphs should drop their alpha on the foe's lane only. Low priority; verify with a real-game screenshot before changing anything.
