---
status: idea
added: 2026-12-28
priority: low
size: small
sim: no
class: bug
---
# In a fight, Space or Enter on a focused button does not also attack or jump

## Goal

`KeyboardAgent.attach` (`src/game/input/keyboard-agent.ts`) reads every keydown whatever its target; only the Tab pseudo-code
looks at it. A player who reaches a fight button with Tab (Shift+Tab from the page) and presses Space or Enter would press the
button and act in the fight too. Read from the code, not run. The Board has this fixed for its own keys (`boardTakesKey`).

## Fix

In `attach`, ignore a Space, Enter or NumpadEnter keydown whose target is inside `button, a[href]`; keep passing its keyup.

## Acceptance

A DOM test that fails before the fix.
