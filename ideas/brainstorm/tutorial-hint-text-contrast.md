---
status: idea
added: 2026-12-02
sim: no
size: S
---

# In-match tutorial hint is nearly invisible on fire and earth arenas

## Problem

A builder reported the bottom tutorial hint text has too little contrast on the fire and earth arena floors. Unverified by this filer (reported from a screenshot, not re-checked).

## Proposed fix

Give the hint a dark backing plate (or outline/shadow) so it reads on every arena. Code lives in `src/game/app/tutorial*.ts` and its CSS.

## Test

An e2e screenshot of the tutorial on the fire and earth arenas, viewed before and after (real-game screenshot, PC router).
