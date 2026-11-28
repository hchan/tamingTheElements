---
status: idea
added: 2026-11-27
---

# Void cast bar and chip element tint

Carried from qa-r52 #2 and qa-r57 (open, low, render-only). Void has only a diamond glyph on the cast bar and the action-bar chip; the other four elements get an element tint. `ELEMENT_COLORS` in `src/game/fx/element-colors.ts` already defines void (0xc080ff), so the cast bar or chip may not read it yet.

Add a void-violet edge to the cast bar and chip, keeping the diamond so identity does not rest on colour. Check with a real-game screenshot on Tour stage 9 (Eternal Void).
