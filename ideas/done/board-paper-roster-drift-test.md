---
status: done
added: 2026-11-30
---
# Board paper-prototype roster drift test

tools/sim/board-paper.ts copies maxHealth and speed of the 24 heroes from src/core/data/characters.ts by hand. Export ROSTER, guard the run behind a main check, and add tests/repo/board-paper-roster.test.ts comparing element, hp and speed with the real data so the copy cannot drift silently.

## Findings

No drift found: all 24 heroes match element, maxHealth and speed. The test asserts that truth; the simulation still runs unchanged when invoked directly.
