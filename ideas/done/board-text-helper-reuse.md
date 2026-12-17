---
status: done
added: 2026-12-16
priority: low
sim: no
size: S
---

# Reuse the shared cap and plural helpers in board text and the tour map

board-lines.ts and board-result-card.ts had private `capital` and `plural` copies of `cap` and `plural` in src/game/platform/text.ts; `heroName` did a no-op roster lookup; tour-map.ts built its stage plural by hand. Import the shared helpers; player-visible text stays identical.
