---
status: done
added: 2026-11-28
---

# Per-hero idle looks for the 12 roster-24 heroes

`src/game/platform/idle-look.ts` has an `IDLE_LOOKS` row for each of the 12 legacy playable races but none for the 12 roster-24 heroes, which stand on their element default (`ELEMENT_IDLE_DEFAULTS`). `idle-look-roster.test.ts` lists them as exempt:

- fire: kindrel, brazgor, ouroth
- water: nykra, glimmaw, abyssor
- earth: quarrak, durrok, umbrel
- air: hyalia, zephra, vortigal

Work: pick a signature and motif per hero from the existing `IdleSignature`/`IdleMotifKind` sets (or add new ones), add the row, and delete the hero from `ELEMENT_DEFAULT_EXEMPT` in the test (it fails when a row exists for an exempt hero). Presentation only; no art generated here. Motifs beyond the element aura may need rig frames (see idle-element-auras.md).

Done 2026-11-29: 12 rows added in idle-look.ts, unique signature+motif per element (pairs only reuse parts across heroes); ELEMENT_DEFAULT_EXEMPT emptied and a uniqueness test added. Motifs beyond the aura may need rig frames.
