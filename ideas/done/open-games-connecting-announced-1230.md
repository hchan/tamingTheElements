---
status: done
added: 2026-12-30
priority: medium
class: bug
Sim: no
---

# "Connecting..." for the open games list is announced

After "Show open games" the "Connecting..." line was a status region inserted already filled, so a screen reader did not read it. It is now inserted empty and filled with `announceLater`.

## Outcome

Fixed. Test: `src/game/app/online-lobby-link.dom.test.ts`.
