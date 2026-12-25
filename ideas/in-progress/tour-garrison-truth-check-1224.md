---
status: in-progress
added: 2026-12-24
priority: medium
class: bug
Sim: no
---

# World Tour and garrison screens: every claim true of the game as built

## Problem

The Help, Versus and Online checks each found several false sentences. The World Tour screens (stage list, stage intro,
hero pick, bonus stages, Tour results) and the garrison, hero detail and objectives screens have not had the same check.

## Fix

Compare each sentence, number, key name and label with the code that implements it; fix the wrong ones, each with a
test that fails without the fix.
