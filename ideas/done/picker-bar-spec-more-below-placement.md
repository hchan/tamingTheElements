---
status: done
size: S
added: 2026-11-29
---
# picker-bar spec still expects the More below tab above the bar

tests/e2e/picker-bar.spec.ts ("the More below tab sits above the bar", WP-HF1) assumes the old placement; the pill now sits inside the Fight bar (10-picker-layout.css, after the picker-more-below-chip fix removed the dead margin). Rerun the spec on the PC (--pc-only), update the assertion to the real placement, and record whether it was already red.

Acceptance: spec green on the PC with the `e2e ran on:` line; viewed screenshot of the 2v2 picker.
