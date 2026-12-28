---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Sentences the game builds from numbers and names always read correctly

## Why
Text assembled at run time (counts, names, joins) is read out to screen readers and shown to players, and a part that is
fine alone can read wrong inside a sentence.

## What
Find the builders of such sentences in src/ui and src/game, test each with none, one, many and missing values, and fix only
the faults a player can reach.
