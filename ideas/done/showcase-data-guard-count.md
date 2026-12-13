---
status: done
added: 2026-12-13
priority: low
---

# Showcase data: guard the facing loop with a count

`src/ui/screens/showcase-data.test.ts` "points right-facing heroes toward the buttons" only asserted inside `if (facing === 'right')`,
so it passed if no right-facing hero was ever returned. It now counts the right-facing cases per slot and expects each count above 0.
