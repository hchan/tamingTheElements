---
status: done
added: 2026-12-08
---

# Share the four-element stage list across src/ui

The literal `['fire','water','earth','air']` was copied in help-backdrop.ts, arcade-versus.ts, guide-data.ts and splash-art.ts. src/ui may import only `@core/index` and `src/game/platform`; core `ELEMENTS` has a different order and includes void, so the list is exported as `STAGE_ELEMENT_LIST` from `src/game/platform/splash-art.ts` and the three ui files use it. Behaviour identical.
