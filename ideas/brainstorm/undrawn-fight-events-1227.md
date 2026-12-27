---
status: idea
added: 2026-12-27
priority: high
---

# Fight things the game never draws

The team fight play check found that the assist partner acted in the fight but was never drawn in the real game (fixed in team-fight-play-check-1227). Rules tests and drawing tests each passed on their own; nothing checked that the running game connects the two.

## Goal

List every live thing the fight rules put on the field or announce (entities, hazards, orbs, minions, status effects, events) and prove that the real fight scene draws or sounds each one. Fix the gaps players would notice, outside src/core.

## Acceptance

- A table in this file: rule output, where the running game shows it, proven or gap.
- A repo or unit test that fails when a new live event or entity kind has no presentation and no written exemption.
- Every player-visible gap fixed with a test that fails without the fix, or closed with a written reason.
