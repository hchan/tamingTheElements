---
status: done
added: 2026-12-08
---
# Reuse TAU in fx files (batch b)

Replace literal `Math.PI * 2` with `TAU` from src/game/fx/tau.ts in brazgor-fx, sky-dust, hyalia-zephra-abyssor-fx, zephra-fx, own-element-fx, status-fx-view. Behaviour identical (x*PI*2 equals x*TAU exactly, doubling is exact).
