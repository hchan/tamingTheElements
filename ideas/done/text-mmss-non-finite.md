---
status: done
priority: low
added: 2026-12-08
---

# text mmss non-finite

mmss(NaN) shows "NaN:NaN", mmss(Infinity) "Infinity:NaN", percentWords(NaN) "NaN percent". Treat non-finite input as 0 in src/game/platform/text.ts.
