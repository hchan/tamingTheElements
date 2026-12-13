---
status: done
merge: 9467aaf04
size: S
added: 2026-11-29
---
# Rake, hoof and damage numbers still drawn after 150 ticks in manual stepping

PC screenshots (procedural-fx-shots spec, after 150 ticks plus 2 s of frames) still show the Talon Rake burst, Hoof Crash burst and the damage numbers, while the spec's fx probes read 0. Commit 775c63496 ("not a renderer bug") rests on the probes alone. Hypothesis: under arena.step in manual mode the drawn fx age on a different clock than the probes.

Next: reproduce on a live clock (no manual stepping); if it lingers there it is a renderer bug, fix it; if only under stepping, make the probe read what is drawn. Needs a viewed screenshot before and after (PC only).
