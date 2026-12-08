---
status: done
added: 2026-11-29
sim: no | size: S
---

# Relax launch pacing at low load

Owner order "do it". `pacingVerdict` gets an optional `load1`; below 20 the gap is 30 s and up to 5 other claims in 10 min are allowed. At 20 or more (or unknown) the 5 min / 2 in 10 min rule is unchanged. Call site passes `os.loadavg()[0]`.
