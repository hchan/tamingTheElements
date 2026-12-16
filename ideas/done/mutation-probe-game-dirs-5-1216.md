---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of 12 src/game/app helpers

27 one-line mutations applied by hand (sed) to board-held, board-keys, board-cursor (axes, pad), board-split-flash, board-power-banner, board-menu-option, online-chat-model, lobby-ping, mode-scaling, lead-names and daily-best-line, then reverted by `git checkout -- <file>`. Cases in src/game/misc-5-mutation-probes.test.ts (18 tests); 23 mutations go red. Equivalent survivors left untested: power-banner `elapsedMs <= fadeStart` (alpha is 0.9 at that point either way), mode-scaling `amount < 0` and `floor` to `ceil` (identical at the 1000 permille scale), lead-names fallback text (needs an ability without a short name). No real bugs found.
