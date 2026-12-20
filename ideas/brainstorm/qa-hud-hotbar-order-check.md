---
status: idea
class: qa
added: 2026-12-19
priority: high
---

# Hotbar key labels follow the bar order

Source: the owner (2026-12-19), screenshot of the arcade action bar: "the numbers in the hotbar are not sequential". The labels read 1, 2 C, 9, 0, 8, 4, 7, 6, 5, 3, -, =, ` from left to right.

Two pieces. (1) Fix: order the slots (or relabel) so the number keys ascend left to right without moving a key binding unless the owner agrees; the touch layout and first-run hint text follow. (2) QA: a DOM test in `src/game/hud/` that reads the rendered action bar and asserts the number-key labels ascend, and an e2e screenshot of the bar at 1280 and 2560 wide in 1v1 and 2v2 in the Evidence.

files: src/game/hud/action-bar-slots.ts and its tests, the touch and first-run hint tests that name keys. acceptance: the new DOM test fails on current main.
