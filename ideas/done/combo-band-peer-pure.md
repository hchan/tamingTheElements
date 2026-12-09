---
status: done
sim: no
size: S
added: 2026-12-08
---

# combo-band-peer-pure

placeComboText in src/game/hud/hud-combo.ts is 100 lines vs a 70 limit. Extract exported pure helpers comboBandX(team, pauseLeft) and peerComboRect(targetX, targetY, w, h, into), plus a trace-fill helper; test in src/game/hud/hud-combo-peer.test.ts. Behaviour unchanged.
