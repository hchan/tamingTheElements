---
status: idea
added: 2026-12-27
priority: medium
class: bug
---
# Help texts match the moves that went live since 2026-12-24

## Problem

Orbs, the Guard feint, partner assist and the delayed team Hyper went live after the last full text check.
Some texts may state the old rules, and some new rules may not be written anywhere in the game.

## Files

Guide cards and tooltips (`src/game/platform/ability-text.ts`, `src/ui/screens/guide-data.ts`), Help
(`src/ui/screens/help*.ts`), tutorial steps, refusal lines, first-run card. Not `src/core`.

## Test

A unit test per fixed text, failing on the old text, with numbers taken from the core constants.

## Acceptance

Every rule claim in the player-facing texts matches the constant or rule in `src/core`.
