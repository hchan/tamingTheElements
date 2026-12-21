---
status: done
added: 2026-12-20
size: S
priority: low
---

# Retire the dead archon spell data (filed 2026-12-20)

`src/core/data/arcade-spells.ts` and `ARCHON_SPELLS_ENABLED` duplicate `arcade-magic.ts`, which M4 (Freeze) and M5 (Remove) made the live source. The only references left are `src/core/data/arcade-spells.test.ts` and the row at `docs/design/dark-flags.md:69`.

Slice: delete the file, its test and the dark-flags row; fix `docs/REPO-MAP.md` if it lists them. No behaviour change, so no SIM_VERSION, golden or baseline change is expected (`pnpm balance:compare` zero diff proves it).

Files: `src/core/data/arcade-spells.ts`, `src/core/data/arcade-spells.test.ts`, `docs/design/dark-flags.md`, `docs/REPO-MAP.md`.

## Outcome

Deleted `src/core/data/arcade-spells.ts`, its test and the `ARCHON_SPELLS_ENABLED` row in `docs/design/dark-flags.md`; no other references existed (REPO-MAP did not list them). `balance:compare` showed zero diff; no SIM_VERSION, golden or baseline change.
