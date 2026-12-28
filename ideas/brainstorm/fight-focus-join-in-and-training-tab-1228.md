---
status: idea
added: 2026-12-28
priority: low
size: small
sim: no
class: bug
---

# The first Tab in Training is Run

## Findings

Seen while reading for `keyboard-focus-in-fights-1228`; not changed there. The join-in picker finding recorded with it is
done in `two-players-one-computer-1228`.

- `src/game/app/training.ts` keeps focus on its "Training" heading when the fight starts, so the first Tab moves focus instead
  of running. A new screen's heading taking focus is the documented rule, so this needs a decision before a change.
