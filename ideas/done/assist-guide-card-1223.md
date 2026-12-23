---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
---
# Assist card in the Guide

List an Assist card in the Guide while `ASSIST_ENABLED` is true, like `delayedHyperCard` in src/ui/screens/guide-data.ts. Plain words, cooldown seconds derived from `ASSIST_COOLDOWN_TICKS`, key label passed in as a parameter (src/ui cannot import src/game/input). No Classic, Arcade, ruleset or Capture words.

Parent: [mvc-assists-and-tag](../brainstorm/mvc-assists-and-tag.md)

## Outcome
Assist card added to commonAbilities (flag arg, key arg); test: src/ui/screens/guide-data.test.ts
