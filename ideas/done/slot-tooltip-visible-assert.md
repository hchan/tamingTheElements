---
status: done
added: 2026-12-15
priority: medium
---
# Assert slot tooltip visible

slot-tooltip.spec.ts only screenshotted when SHOT_DIR was set. It now compares a hovered canvas frame with a no-hover frame for the first, mid and last box (the tip is a Phaser Text, not a DOM node), so it fails when no tooltip draws.
