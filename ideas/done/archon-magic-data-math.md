---
status: done
added: 2026-12-18
priority: medium
sim: no
---

# Archon magic data and pure math (slice M1)

Slice M1 of `archon-magic-resource.md` (design: `docs/design/archon-magic.md`). Adds `src/core/data/arcade-magic.ts` (constants, `MagicSpell`,
`MAGIC_SPELLS`, Freeze and Remove numbers) and pure integer helpers in `src/core/sim/systems/arcade/magic-math.ts` with a test. Nothing in the sim imports them.
