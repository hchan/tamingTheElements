---
status: done
priority: medium
sim: no
size: S
added: 2026-12-08
---

# Hero kind words single source

`KIND_WORDS` and `KIND_MARKS` were duplicated in `src/ui/screens/hero-abilities.ts` and `src/ui/screens/hero-info.ts` (identical values).
Export them from hero-abilities.ts, import them in hero-info.ts, delete the copies. Test pins `KIND_WORDS.capture === 'Snag'` and key coverage of both tables.
