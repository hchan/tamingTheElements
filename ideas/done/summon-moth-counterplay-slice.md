---
status: done
priority: low
added: 2026-12-08
---

# Summon moth: counterplay slice

Goal: counterplay rules for the Ember Moth (dark, withSummons only, no SIM bump, no new event kinds).

Done: an armed enemy Puddle overlapping a live moth douses it (`trapTriggered` doused, no burst); a Water hero's shot over a moth douses it (`douseMoths`, hooked beside the fire douse in projectile.ts); the owner's KO removes the moth without a burst. Snag only targets fighters (entity table), never the trap table, so a moth is not targetable (test pins it). Tests: trap-moth-counter.test.ts (mutation proven: dropping the counter pass fails the Puddle and KO tests).

Remaining: task 5 (go-live balance run and SIM_VERSION bump), and AI use if not merged.
