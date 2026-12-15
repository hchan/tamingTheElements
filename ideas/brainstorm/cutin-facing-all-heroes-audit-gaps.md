---
status: idea
priority: medium
sim: no
added: 2026-12-15
---

# Facing audit gaps (all 24 heroes, 2026-12-15)

The pixel audit (4 read-only auditors, frame 0 of each baked row) found no wrong sheet row, but: part 4 crops of umbrel, vortigal and wispera were garbled (judged at ~100 px from full sheets); cut-ins were not viewed for abyssor, brazgor, curomo, durrok; later frames of each row were not compared; fiara has no hurt, dash, KO, victory or tagIn rows. The nykra cut-in runs east while its sheet looks west (builder cutin-mirror-by-side). Follow-up: re-crop the three garbled heroes with the pngjs montage tool, and pin each hero's cut-in native facing in a test.
