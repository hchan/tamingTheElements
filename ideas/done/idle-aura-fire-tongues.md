---
status: done
added: 2026-11-29
---

# Idle aura: fire flame tongues replace triangle licks

sim: no | size: small

Ported by hand from commit 2335a3e66 (IA8) onto the split idle-aura modules: fire has no line segments now; 4 soft flame parts (shoulders and crown) with a teardrop atlas cell painted in idle-aura-paint.ts, taller-than-wide scale in idle-aura-view.ts, LineKind.lick removed in idle-aura-look.ts. Earth and water values untouched. Test: the "fire flame tongues (IA8)" block in src/game/fx/idle-aura.test.ts.
