---
status: idea
added: 2026-12-23
priority: low
parent: signature-slot3-echo
---
# Echo Resonance Chime: measure 9/800 and 8/700 (1v1, then 2v2)

9/700 is NO-GO at SIM_VERSION 174 (Echo +5.7 pp 1v1, [echo-chime-remeasure-1223](../done/echo-chime-remeasure-1223.md)). Measure `CHIME_DAMAGE`/`CHIME_COOLDOWN_TICKS` 9/800 and 8/700 with all three chime flags on vs off, same tooling and seeds (1v1 16 seeds `--roster full`; 2v2 `--seeds-2v2 16` to 64 for any set that passes 1v1). GO = no hero moves 5 pp or more. Run when Mac load is normal through `cpu-slot` (the last attempt exited 75 at load over 100). Measurement only.
