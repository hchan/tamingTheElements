---
status: done
priority: low
added: 2026-12-23
---

# No delayed hyper chain while an assist is on screen

## Problem

`delayedHyperContextOf` hard-coded `duringAssist: false` (design risk R10, Tag rule 6): with yAssist on, a chain could tag in the assistant on screen.

## Proposed fix

Read `s.assist.length > 0 && AssistT.phase !== none` as swap.ts does; the AI reads `a.assist.own.phase`. Dark: no new state, no SIM_VERSION bump.

## Test

src/core/sim/systems/arcade/delayed-hyper-assist.test.ts

## Outcome

Done. `delayedHyperReady` is false while the team's assist phase is entering (test above, fails on old main) and the AI adds no `Cmd.super`. R10 closed in docs/design/delayed-hyper.md.
