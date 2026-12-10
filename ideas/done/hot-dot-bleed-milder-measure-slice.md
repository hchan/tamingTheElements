---
status: done
priority: low
added: 2026-12-10
---
# Measure a milder bleed flag-on

One tuning (bleed durationTicks 100 to 50, magnitude and stacks unchanged; flag stays default false), BLEED_ENABLED and withOverTime forced on locally (reverted), balance:compare arcade.
Measurement (hot-dot-bleed-milder-measure-slice, 2026-12-10, measurement not estimate): Normal AI, 1v1 `--roster full` (16 seeds) and `--team-size 2` (8 seeds). Control numbers are those of hot-dot-bleed-static-measure-slice (withOverTime only).
- 1v1: rokcore 44.3% to 48.6% (+4.0pp vs control 44.6%, was +7.3pp), treenoc 38.9% (control 40.2%, still below 40; was 39.1%). Outside 40-60: lavax 64.9, ouroth 61.4, treenoc 38.9 (lavax/ouroth are the control's, not bleed's).
- 2v2 vs baseline: glimmaw +15.2, lavax +8.2, umbrel -7.6, zephra -7.0, pax -6.0 exceed 5.0pp; glimmaw and lavax match the control's own shift, the rest have no control row recorded (8 seeds, noisy).
- Verdict NO-GO (treenoc still under 40% in 1v1; 2v2 not within 5.0pp). Stopped after one tuning. The 50-tick duration stays in the data (flag off, identical behaviour; test in ot-bleed.test.ts). Flag stays false; flipping bleed would need a different lever (treenoc is the weak hero, so rock-pellet may be the wrong rider) plus SIM_VERSION bump and golden re-record.
