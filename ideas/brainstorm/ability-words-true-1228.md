---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---

# Ability, trap and hero words do not all match the live rules

## Goal

Every ability, trap, Snag and hero sentence a player reads is true under the live rules. Words only: no rule, number, id or event changes.

## Files

- src/core/data/text-ids.ts
- tests/repo/ability-words-match-rules.test.ts
- src/ui/screens/guide-data.test.ts

## Acceptance

- A guard test runs the real rule behind each changed sentence and fails on the old words.
- No golden, baseline, fixture or SIM_VERSION change.
