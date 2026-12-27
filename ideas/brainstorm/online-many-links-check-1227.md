---
status: brainstorm
added: 2026-12-27
priority: high
class: bug
---
# Online stays in step on many bad connections and with every hero

The Online checks for the new fight moves use one simulated connection (seed 5) and one pair of teams. That one setup already
found three faults. A fault that needs another hero, team size or connection would only show up as a broken match for a player.

- Goal: play many simulated Online matches (all released heroes, 1v1, 2v2 and 3v3, several delay, jitter and loss patterns) and look for
  disagreement between the two players, lost or doubled presses, repeated sounds or effects, and stalls that never recover.
- Acceptance: every fault found is fixed with a test that fails without the fix, or written up here; a small fixed set stays in the normal tests.
