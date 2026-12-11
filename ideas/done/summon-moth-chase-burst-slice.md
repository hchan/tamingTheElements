---
status: done
priority: low
added: 2026-12-08
---

# Summon moth: chase and burst slice

Goal: with withSummons on a fire hero plants the Ember Moth, which chases the foe and bursts (dark, no SIM bump).

Done: trapKindOf returns moth for a fire hero only with withSummons; an armed moth steps MOTH_STEP_PX per axis toward the foe, bursts on overlap or endAt for MOTH_DAMAGE in a MOTH_BLAST_PX blast (blastCover honoured, douses nothing). Tests: trap-moth.test.ts. Dark: flag off, goldens unchanged.

Remaining: tasks 3-5 (AI use, counterplay rules, go-live balance run and SIM_VERSION bump).
