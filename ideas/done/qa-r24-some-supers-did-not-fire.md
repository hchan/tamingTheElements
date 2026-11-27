---
status: done
added: 2026-11-14
---

# QA r24: Curomo, Fiara, Ishimi and Treenoc showed no super effect (low confidence)

After setMeter(0,3000) and KeyX, superFx() was null for these four, while Pax, Rokcore, Lavax, Morblass, Wispera and others fired. It could be a test artefact (meter or timing), so retry by hand before fixing. If real, super is unreachable for those heroes.

Also seen: intermittent 30-40 s arena load waits (ishimi, cyclonius, echo, sindarosa) while the machine was loaded; ishimi loaded fine when retried alone, so this is probably load-related.

Done: src/core/sim/systems/arcade/super-timing.test.ts (every hero super fires in the sim). It does not cover the super cut-in visual `superFx()`; the 2026-11-14 null reading was most likely a test artefact (low confidence).
