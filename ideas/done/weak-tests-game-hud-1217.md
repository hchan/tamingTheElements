---
status: done
added: 2026-12-17
Sim: no
---

# Weak assertions in src/game/hud tests (first 12 files)

Pinned exact values (measured, pure functions, deterministic) in the first 12 alphabetical files of src/game/hud/*.test.ts with weak matchers: action-bar-arcade, action-bar-slots, action-bar-view, ambient-badge, arcade-hud-numbers, arcade-hud, bars-pure, cleanse-clock, combat-text, combo-anchor, element-mark, foe-tray. Tests only, no production change.

Real reverted mutation per file (each failed the touched test, then restored with git checkout): action-bar.ts cleanse progress divisor x2; MIRROR_GAP 3 to 4; action-bar-view panel width halved; ambient rain line lowercased; NUMBER_BANNER_ALPHA 0.4 to 0.45; lifeTicks maxTicks 12 to 11 (13 survived: the doubled step gives 12 ticks either way); BAR_LINE 10 to 9; leftIn minus 1; combat-text number glowBlur 8 to 9; COMBO_SLIDE_EXTRA 40 to 50; void hole one vertex dropped; foe-tray chips.slice(1).

Left deliberately weaker: action-bar-view icon count (`images.length` > 0, art/manifest dependent) and the combo-anchor invariant sweep bounds; ambient lines use a sentence-shape regex instead of exact text (content may change).

## Files left (still containing weak matchers, not in the first 12)

status-labels.test.ts, swap-notice.test.ts, tag-fx.test.ts, tag-out-fx.test.ts, tag-view-draw.test.ts, plus any other of the 28 files sorting after foe-tray.test.ts.
