---
status: done
added: 2026-12-13
priority: low
---
# idle-aura test count guards

src/game/fx/idle-aura.test.ts loops over `looks` and over counts returned by the function under test, so an empty list or a zero count made every expect vacuous. Added a non-empty `looks` guard and counters asserting parts and segments checked > 0 in each loop.
