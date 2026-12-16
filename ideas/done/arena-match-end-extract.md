---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# arena-match-end-extract

Moved the end-of-match scheduling (1200 ms onEnd, World Tour stage fade-out) out of Arena.advance into `src/game/scenes/arena-match-end.ts`. No behaviour change; parity U15 test and PARITY.md point at the new file.
