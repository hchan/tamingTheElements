---
status: done
added: 2026-12-01
source: scout c4 refill6
sim: no
size: S
---

# Explicit Reduce motion OFF must win over a reduced-motion OS

tutorial.ts and scene-wipe.ts (via Arena/Cinematic) OR'd the OS media query into the resolved pref, so a player who turned
Reduce motion off on a reduced-motion OS still got reduced motion there. Both now use `getPrefs().reduceMotion`.
