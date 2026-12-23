---
status: idea
added: 2026-12-23
priority: low
size: S
sim: dark
class: balance
parent: super-jump-ai-trigger-remeasure-1223
---
# Super jump arm B: 32-seed measure and a per-hero look at morblass, glimmaw, rokcore

Arm B failed the 5 pp bar on seed base 2002 at 16 seeds (morblass -5.7, glimmaw +5.5, rokcore -5.4) while passing on 1 and 1001. Re-measure with 32 seeds per base (`balance:compare --seed S`, own flags-off run per base) to separate noise from a real shift; only if a hero stays past 5 pp on most bases is a per-hero lever worth building. Until then SUPER_JUMP_ENABLED stays off.
