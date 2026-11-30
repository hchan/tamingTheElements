---
status: done
added: 2026-11-15
sim: yes (scripted AI geometry; goldens) | size: small | blocked-by: none
---

# AI "toward" uses a half-sum of centres

The AI direction towards the foe is built from a half-sum of box centres, which loses a pixel on odd widths and differs from the sim centre-distance. Check whether it makes the gap rule off by one and unify it.

Blocked: sim. The fix changes the scripted AI's movement (`toward` in `src/core/agents/scripted-ai/arcade-ai.ts`), so it is a src/core change and needs the sim gate, goldens and balance check. Checked on main 2026-11-27: `toward` uses the same centre maths as `centreDist` (`arcade-ai-trap.ts`), but compares against the foe's float half-width (`opp.w / 2`), not the integer gap rule. For integer positions this does not by itself prove an off-by-one, so the question needs a sim run before any unification.

Progress (2026-11-28, ideas hygiene): cb0a77e73 only recorded the blocked note. Nothing shipped; still needs a sim run (src/core change).
