---
status: done
title: arcade-defence.spec.ts reds in the 4-worker important-tier run
priority: high
added: 2026-12-20
class: bug
---

Tonight's 4-worker important-tier run on the PC (sha 33f3d4b) failed tests/e2e/arcade-defence.spec.ts at lines 111, 138 and 160, all "Test timeout of 60000ms exceeded" (1.1 m, 1.2 m, 1.1 m / 51.9 s), once with `page.goto: net::ERR_ABORTED`.

Cause: load flake plus over-long tests. Alone on the PC the same specs pass in 24 s, 35 s and 18 s, so there is no product bug (no src/core change). Under 4 workers the runtime roughly doubles, and the 35 s and 24 s tests carry two full match loads each, so they cross the 60 s budget.

## Outcome

tests/e2e/arcade-defence.spec.ts split so no test carries two heavy loads: the Fire Blast trails, and the Classic-never-loads-the-view check, are their own tests. Alone the five tests take 11 to 24 s each. No timeout raised, no retries added. Long gate (visual, no tag).
