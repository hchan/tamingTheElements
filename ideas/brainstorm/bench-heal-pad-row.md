---
status: idea
priority: medium
added: 2026-12-12
sim: no
size: S
---

# bench-heal-pad-row

Goal: Finish ideas/brainstorm/support-bench-heal.md (its last open item, "a pad row is still open"): add a `benchHeal` row ("Bench Heal") to PAD_ROWS and map it in gamepad.ts ROW_CMDS to `Cmd.elemental | Cmd.down` for Arcade only (undefined for Classic), as key-map.ts does for the BracketLeft key. Standard buttons 0-16 are all taken, so the default is button 17 (rebindable in Settings); the Help gamepad table lists the row. Then move support-bench-heal.md to ideas/done.

Files: src/game/platform/input/pad-bindings.ts, src/game/input/gamepad.ts, src/ui/screens/help-controls.ts

Test: unit test that padButtonsFor({}, true)[17] === (Cmd.elemental | Cmd.down) and padButtonsFor({}, false)[17] is undefined; padBind and parsePadOverrides keep the new row clash-free; help-controls row test lists "Bench Heal". Fails without the row.

Acceptance: gate:fast green; no src/core change; player-facing copy has no banned words; support-bench-heal moved to done.
