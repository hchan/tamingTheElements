---
status: done
shipped: "Already on main before this pass (64a0cd82: ELEMENT_TINT[0] void violet drives the action-bar chip edge, pinned in action-bar.test.ts); no separate cast bar exists in src, so nothing further to build."
added: 2026-11-27
---

# Void cast bar and chip element tint

Carried from qa-r52 #2 and qa-r57 (open, low, render-only). Void has only a diamond glyph on the cast bar and the action-bar chip; the other four elements get an element tint. `ELEMENT_COLORS` in `src/game/fx/element-colors.ts` already defines void (0xc080ff), so the cast bar or chip may not read it yet.

Add a void-violet edge to the cast bar and chip, keeping the diamond so identity does not rest on colour. Check with a real-game screenshot on Tour stage 9 (Eternal Void).
