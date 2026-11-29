---
status: idea
added: 2026-11-29
---

# Combo pop before/after screenshot

The pop tweak (COMBO_POP_SCALE 0.4 to 0.3, 1 - t^2 settle, combo-anchor-polish) shipped without a headless screenshot: `pnpm e2e -- tests/e2e/combo-anchor.spec.ts -g "5:"` got exit 89/95 (PC short lane busy, Mac load 17-20 over 14). Rerun with `SHOT_DIR=<dir>` on this and the previous commit and compare `pop-<view>.png`. Also: tests/repo/ideas-queue.test.ts fails on main for ideas/done/main-bar-p2-mirror.md (status 'done' not allowed? expected to include 'idea').
