---
status: done
added: 2026-12-01
sim: no
size: S
---

# Reshoot decor props after the stage-noise alpha fix

Merge the stage-noise fix and the decor props change (1.3x + outlines), reshoot the four stage floors with `tests/e2e/arcade-stage-floors.spec.ts`, and judge the props visually.

## Result

Merged decor props + noise fix render correctly in all four stages; no code change needed. Shots: `.scratch/decor-props/shots/arcade-{fire,water,earth,air}.png`.
