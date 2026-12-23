---
status: idea
added: 2026-12-23
priority: medium
size: S
sim: no
class: balance
parent: mvc-dash-roll-cancel
---
# Roll trigger-range and landing-distance sweeps (dark, measurement only)

Goal: the cooldown/recovery sweep ([mvc-roll-superjump-sweep-1223](../done/mvc-roll-superjump-sweep-1223.md)) found no set under 5 pp. Measure the other levers with ROLL_ENABLED and ARCADE_AI_ROLL_ON on (cooldown/recovery stay 240/36): ROLL_TRIGGER_PX 63 and 117 (default 90, -30% / +30%), ROLL_LAND_PX 17 and 31 (default 24), 1v1 full roster 16 seeds against a fresh flag-off run; 2v2 only for a set that passes 1v1. GO = no hero moves 5 pp or more. Knobs made env-driven locally and reverted; no src or fixtures change.
