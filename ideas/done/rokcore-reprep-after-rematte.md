---
status: done
added: 2026-12-17
priority: medium
---
# Rokcore re-prep after re-matte

## Goal
rokcoreLarge.png was re-matted in 3e0601cd0 but the rig was not re-prepped (parts/body.png old; prep.lock.json hash edited by hand).
Run the real `prep.py rokcore`, `assets:bake`, `assets:sheets`, re-record prep.lock.json, and judge old vs new idle.

## Verdict
Art director check (idle/E/00, old left, new right: `imgWorkArea/verdicts/rokcore-reprep-after-rematte/idle-E-00-old-left-new-right.png`).
Overall 4. Full body, bbox identical (x 20-218, y 24-228 of 240, no cropping), no halo seen, same pose and design; matte edges
marginally cleaner. Not worse than the current baked sprite: ACCEPTED. Only rokcore files changed in the bake.

## Outcome

Done: merged in c034ccf0a (re-prep, bake and sheets re-recorded, only rokcore files changed); art director verdict ACCEPTED, see Verdict above.
