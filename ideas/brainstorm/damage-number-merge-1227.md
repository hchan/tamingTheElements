---
status: idea
added: 2026-12-27
priority: medium
sim: no
---

# Damage numbers side by side read as one number

Seen in a World Tour screenshot (unpictured-screens-1227): "30" and "109" and "145" on one line read as "30109145". The pictures were
taken in stepped mode, so measure first whether it happens at normal speed.

- Measure: over seeded 1v1 and 3v3 fights, how often two numbers alive at once sit on the same line closer than a digit's width.
- If it is rare (under 1% of numbers), close this with the figures. If not, space by the number's drawn width.
- Test: a unit test with the measured collision that fails on the old spacing.
