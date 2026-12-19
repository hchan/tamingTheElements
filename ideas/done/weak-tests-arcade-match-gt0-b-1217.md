---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Pin weak arcade match assertions (devil, flutter, slime)

`arcade-{devil,flutter,slime}-match.test.ts` asserted `plants > 0` and `firstPlant >= 0` on a seeded
120-tick match. Pinned to the measured, twice-run value: `plants === 1`, `firstPlant === 0` (all three).
Mutation (removing the canPlant guards trapIn, team cap and trapSpotFree, plus the rule's own-trap check)
makes plants exceed 1 and fails the new assertion; the old `> 0` still passed.
Left: chime, gnarl, leech, tusks, trap-flag-matrix, bench-heal matches.
