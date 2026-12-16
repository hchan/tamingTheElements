---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Tautology scan 18 (hud/audio/views/input/platform/tools tests)

Added non-empty guards before vacuous `every()` assertions in action-bar-arcade, action-bar-view, foe-tray, hud-numbers, hud-classic-row, action-bar-slots and arcade-hud-numbers tests (10 sites). Mutation proof: foeSegments returning [] in high contrast now fails (it passed before).
