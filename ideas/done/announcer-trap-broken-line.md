---
status: done
added: 2026-12-10
priority: low
---
# Announcer: line for a broken trap

Parent: [signature-slot3-rokcore](../brainstorm/signature-slot3-rokcore.md). The dark slot-3 traps (Stone Shell, Dust Devil, Ember Flutter) end with `TrapReason.broken`, which `trapAnnouncement` in `src/game/a11y/announcer.ts` did not handle, so it read as "triggered". It now returns a low-importance "Your/Enemy <trap> broken." line with its own `trap{Mine,Foe}<kind>Broken` key, covered in `src/game/a11y/announcer-gaps.test.ts`. No sim change.
