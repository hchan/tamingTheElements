---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Design docs: flag and status line drift

Two docs said things the sim no longer matches. `docs/CC-ANIMATION-AUDIT.md` row 21 called bleed "dark by default" although
`BLEED_ENABLED = true` (live since SIM_VERSION 166). `docs/design/action-bar-kits.md` said "No `src/core` change" although the
trap-kit life constants (LEECH, TUSK, MAW) and several dark-flag kit items exist in `src/core/data/arcade-traps.ts`.

Fix: reword both, and pin them with tests (`tests/repo/cc-animation-audit-doc.test.ts`, extended
`tests/repo/action-bar-charge-dash-doc.test.ts` with the section 1 trap numbers).

Closed 2026-12-19: shipped in 61764fd40
