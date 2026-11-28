---
status: done
added: 2026-11-28
source: idea-b104 (follow-up to b88)
---

# Tab wraps on every DOM screen

b88 fixed Tab on the main menu only. Settings, Help, Versus (picker and results), Online and the Victory/Defeat results let Tab fall to the browser chrome or the BODY stop.

Shipped: shared `src/ui/tab-wrap.ts` (`installTabWrap`, extracted from main-menu) now used by main menu, Settings, Help, results, Versus and Online, with a dom test each (`src/ui/tab-wrap-kit.ts` helper).
