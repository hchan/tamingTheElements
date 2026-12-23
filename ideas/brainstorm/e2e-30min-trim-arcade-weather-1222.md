---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---
# e2e 30-min trim: tests/e2e/arcade-weather.spec.ts (e2e-30min-trim-arcade-weather-1222)

Cut the wall time of tests/e2e/arcade-weather.spec.ts by 15% or more (175 s test time in the 2026-12-21 full PC run, measurement)
without losing a behavioural assertion. Do not touch arcade-pan.spec.ts or tests/e2e/support/.
