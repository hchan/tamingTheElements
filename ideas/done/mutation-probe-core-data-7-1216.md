---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation probe: src/core/data helpers, batch 7 (mutation-probe-core-data-7-1216)

About 30 hand mutations in data/elements, size, release, characters, ids, arcade-snapback, arcade-counter-swap and arcade-assist, each run against the new `src/core/data/data-7-mutation-probes.test.ts` (13 cases, none of these helpers was imported by a mutation-probe test). All but the equivalents below go red: element relation direction, size multiplier signs and floors, width/height floor (needs size 67), box scaling, sizeOfDef/boxOfDef fallbacks, drawn extra default, isReleased, isLegacyCharacter, getCharacter throw, slug regex and abilityId check, snapback and counter-swap conditions, assistRowFor variant.

Equivalent, no test: sizeOfSlug clamps to SIZE_MIN and SIZE_MAX (no listed slug is outside 50..400). No production file changed; every mutation reverted.
