---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Tour: "1 continues left" and splash skipped by key repeat

Two small defects, one commit.

- A: `tour-cards.ts` resume card says "1 continues left"; use `plural()` so 1 gives "1 continue left".
- B: `tour.ts` stage-splash `onKey` skips on Enter/Space without checking `e.repeat`, so holding Enter skips the 1.2 s splash. Ignore repeats.
