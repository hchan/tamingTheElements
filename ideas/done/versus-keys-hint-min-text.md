---
status: done
added: 2026-12-02
---

# Versus keys hint: 14px floor and a backing plate

Problem: the local two-player keys hint #arcadeKeysHint (src/game/app/arcade-versus.ts:58, CSS src/ui/styles/main/05-action-bar.css:34) uses about 11px white text with only a text-shadow, under the desktop 14px floor and possibly low contrast over bright arenas.

Proposed fix: font-size max(14px, <old>) and a dark backing plate.

Test: tests/repo/versus-keys-hint-min-text-css.test.ts plus an e2e screenshot.
