---
status: done
added: 2026-12-23
priority: low
size: S
sim: no (AI and view only while dark)
class: feature
---

# Assist AI per-kind trigger (S12b)

Parent: [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md); follows `assist-s12-ai-rules-1223`.

S12 calls an assist on one generic rule (free, partner healthy, foe in 480 px, no shot due). Each assist kind (projectile, pressure, antiAir, heal, trap) wants its own trigger: e.g. antiAir when the foe is airborne, heal when the caller is low, projectile at range, pressure up close. That needs the called variant's kind in `ArcadeView.assist` (today the view carries phase, readyIn and canCall only).

acceptance: the view exposes the assist kind for the own team; `assistCall` branches per kind; tests per kind row; knob stays dark; Classic hashes unchanged.

## Outcome

Done (dark; the knob `ARCADE_AI_ASSIST_ON` stays false, no SIM_VERSION bump). `ArcadeView.assist.kind` (observation-assist.ts `calledAssistKind`) carries the own team's first living bench hero's variant kind; `assistCall` (arcade-assist-call.ts `kindFits`) branches per kind: antiAir needs an airborne foe (feet 120 px above the caller's), heal a caller under 500 permille hp, pressure a foe within 200 px, projectile and trap a foe at 200 px to 480 px; no kind keeps the S12 rule. Thresholds are ESTIMATES. Tests: src/core/agents/scripted-ai/arcade-assist-call.test.ts ("assistCall per kind"), src/core/agents/observation-assist-view.test.ts (kind rows), tests/repo/arcade-assist-ai-dark.test.ts (knob-off identity, unchanged).
