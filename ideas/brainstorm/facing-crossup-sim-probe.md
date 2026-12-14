---
status: idea
priority: high
sim: no
added: 2026-12-14
---

# Probe: does the aim go stale when fighters cross, stun, guard or dash?

files: src/core/sim/systems/arcade/aim-crossup.test.ts (new). Goal: record current behaviour with tests that pass today: the aim stays stale through stun, guard and dash when the foe crosses (movement.ts:92-123, stun.ts canAct), at dx=0 (dir8FromSigns returns -1, setAim stores 0), and when |dx|*2 <= |dy| (aim.ts dirToward). Name each case after the bug it shows. No behaviour change. Acceptance: green, no src change, report which cases show a turn-away. Source: Opus planner 2026-12-14, owner report heroes facing the wrong way.
