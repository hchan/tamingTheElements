---
status: in-progress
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
