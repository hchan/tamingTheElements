---
status: done
added: 2026-11-14
---

Closed as stale: point-in-time QA scorecard of an old dev build, superseded by later QA rounds (same as qa-r10-scorecard-and-status); open items were re-filed as separate ideas.

# QA r29 scorecard

Scores (0-5, vs Street Fighter / MvC): Fun 3.5, Graphics 3.5, Readability 3.0 (unchanged from r28; overlapping floaters and hidden chips cap readability).

## r28 fixed (confirmed with screenshots)
- Earth strike: no white box, no sun-beam.
- Phone result card hides the K.O. banner.
- Phone menu row clear of art.
- Super damage lands about frame 17 (fiara), 19 (curomo), 23 (rokcore); sfx fires, no black box on banner.
- Touch pause: Pause button and dialog work.
- LAVA and ROCKFALL chips visible.

## Still broken / new
See qa-r29-hazard-chips-hidden-by-weather-bar, snag-text-pileup, phone-hud-names-and-tooltip, earth-strike-weak-impact, tour-void-stage-earth-arena, round-result-card-on-desktop.

## Not verified
ROUND 2 banner, desktop Help and Settings. Screenshots in ~/claudetmp/qa29/shots/.

- 2026-11-14: hit marks reworked (signature-view.ts): soft layered glow instead of flat discs, plus an expanding element ring and radiating shards on fire, earth and air.
