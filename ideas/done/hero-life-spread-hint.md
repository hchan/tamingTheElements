---
status: done
added: 2026-12-01
---

# Hero Life spread hint

## Problem
The hero panel shows Life as a bare number, so players cannot tell whether a hero is tanky or fragile.

## Fix
`lifeSpreadHint` (src/ui/screens/hero-info.ts) compares a hero's Life with the visible roster's Life values (the same `lifeOf` the panel already reads) using the lower and upper terciles as cut points, and returns "high", "average" or "low". `heroPanel` shows it as a small word after the Life number (`.heroLifeHint`).

## Test
src/ui/screens/hero-panel.dom.test.ts: the highest-Life hero reads "high" and the lowest reads "low".
