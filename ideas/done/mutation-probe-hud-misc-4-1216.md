---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of meter-math, stun-secs, cast-lock, hit-tier-label, cancel-window, cut-numbers, combo-cut and avoid-rects

Not probed by earlier batches (checked every existing *-mutation-probes test and the queued hud-helpers, hud-input-3 and views-fx-3 branches). 21 one-line mutations applied by hand (perl) to 8 modules, each reverted by `git checkout -- <file>`; 24 cases in src/game/hud/hud-misc-4-mutation-probes.test.ts (node-only). Cases were written first and each mutation then run against the new test: 21 of 22 go red (3 needed a second case: METER_BARS cap, chip touching the band, slide limit equal to the distance). Sibling tests were not run separately per mutation, so "survived the siblings" is not measured here. No real bugs found.

One equivalent mutation left: meterX team 1 `innerX + METER_INSET` to `-` (METER_INSET is 0 today; it would matter only if the constant changes).
