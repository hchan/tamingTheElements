---
status: in-progress
added: 2026-12-24
priority: medium
class: bug
Sim: no
---

# Every lesson and hero drill can be finished by following its card

A player who does what each how-to-play card says must finish lessons 1 to 11 and both box drills and Super for every
playable hero. Measure first in the headless sim, then fix in the tutorial and drill layer, not in `src/core`.
Also the Lesson 9 flake in `tests/e2e/tutorial.spec.ts`: old and new lesson cards were both in the page during a restart.
