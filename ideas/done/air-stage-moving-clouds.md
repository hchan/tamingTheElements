---
status: done
added: 2026-11-27
source: qa-r49-findings.md (open items; qa-r48 #10)
---

# Air stage moving clouds

The Air stage floor is now violet-blue with swirl marks and reads apart from Water. It still has no moving elements, so it does not read as wind. Low priority.

Idea: drifting cloud shadows across the floor and a light sky tint, drawn as a cheap layer (no sim effect). Check with a real-game Air stage screenshot against the Water stage.

Done 2026-11-29: src/game/fx/terrain-clouds.ts (4 drifting cloud shadows plus a faint sky wash on the air stage, view only; test terrain-clouds.test.ts). Shot: .scratch/air-clouds/air-after.png.
