---
status: idea
priority: medium
added: 2026-12-15
sim: no
size: S
---

# assist-pad-stick-flick

Goal: Pure edge detector: fires once when axes 2/3 leave deadzone 0.4 and re-arms inside it. Dark until bound.

Files: src/game/input/stick-flick.ts, src/game/input/stick-flick.test.ts

Test: one fire per flick; none while held or inside the deadzone

Acceptance: gate:fast green
