---
status: idea
added: 2026-12-11
sim: no
size: S
blocked-by: sim hold (edits src/core/data/text-ids.ts)
priority: medium
---

# Counterplay lines in the signature trap Guide text

`SIGNATURE_TRAP_TEXT` effect lines in src/core/data/text-ids.ts lack the counterplay written in docs/design/signature-traps.md for Brine Leech, Ashen Maw, Lava Crack, Bloat Slime and Grave Tusks. Resonance Chime also lacks "leave the radius / Guard the second ring".

Fix: add one short counterplay sentence per trap from the design doc. Test: extend the guide-data test so each signature trap entry has a counterplay phrase.
