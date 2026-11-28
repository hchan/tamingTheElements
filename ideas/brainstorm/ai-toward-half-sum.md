---
status: idea
added: 2026-11-15
sim: yes (scripted AI geometry; goldens) | size: small | blocked-by: none
---

# AI "toward" uses a half-sum of centres

The AI direction towards the foe is built from a half-sum of box centres, which loses a pixel on odd widths and differs from the sim centre-distance. Check whether it makes the gap rule off by one and unify it.
