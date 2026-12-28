---
status: done
added: 2026-12-28
priority: low
size: small
sim: no
---

# In Training the first Tab reaches the side panel, on purpose

## Findings

Seen while reading for `keyboard-focus-in-fights-1228`; not changed there. The join-in picker finding recorded with it is
done in `two-players-one-computer-1228`.

- `src/game/app/training.ts` keeps focus on its "Training" heading when the fight starts, so the first Tab moves focus instead
  of running. A new screen's heading taking focus is the documented rule, so this needs a decision before a change.

## Outcome

Closed without a change (coordinator decision, 2026-12-28). Training is a page with controls beside the fight, so somebody who
plays by keyboard alone needs the first Tab to reach them, and a screen reader needs the heading to take focus first. Run has
its own key and works from the first press; Tab runs in the fights that have no panel beside them.

## Files

- none: no code changed
