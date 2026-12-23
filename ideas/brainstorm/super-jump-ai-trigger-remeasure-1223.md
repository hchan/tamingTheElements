---
status: idea
added: 2026-12-23
priority: low
size: S
sim: dark
class: balance
parent: super-jump-global-ai-trigger-1223
---
# Super jump AI trigger: re-measure arm B on another seed base

Arm B (CHANCE_PM 20, 300-540 px) passed the 5 pp bar by 0.1 pp (abyssor +4.9) at Hard, 16 seeds. Repeat runs are byte-identical, so noise cannot be measured by rerunning. Add a `--seed` option to balance:compare (tools/sim/balance.ts, report-only runs) and re-measure B on 2 other seed bases or with 32 seeds before any SUPER_JUMP_ENABLED flip.
