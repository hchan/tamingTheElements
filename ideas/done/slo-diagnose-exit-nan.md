---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# slo-check --diagnose-exit NaN reads as ok

`--diagnose-exit` with no value or a non-number gave NaN and the push stage fell through to ok. Accept only a whole number 0..255; anything else maps to 22 (unknown, warn).
