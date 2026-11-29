---
status: idea
added: 2026-11-29
---

# kindrel-cinder-spray-loop-integration

The art session approved a keyed Kindrel cinderSpray loop body (920x460 RGBA, 4/5 from the art-director). It beats the shipped `cinderSprayLoop.png`.

Work:
- Add a CPU flicker strip: per-frame jitter of the approved body, keeping the rightward direction (no GPU round needed).
- Integrate the strip in place of the shipped cinderSprayLoop asset (manifest entry, view wiring, real-game screenshot as proof).

Out of scope: Umbrel sporeBurst, Hyalia stingingFilament and boulderRoll stay procedural after two failed GPU rounds.
