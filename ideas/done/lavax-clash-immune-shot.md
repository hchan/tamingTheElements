---
status: done
added: 2026-11-29
priority: medium
---

# Lavax clash-immune damage source (optional, softens 0% vs Morblass)

sim: yes | size: medium | blocked-by: owner wants the pairing softened

From [lavax-morblass-and-team-findings](../done/lavax-morblass-and-team-findings.md) (2026-11-28 findings, SIM_VERSION 122): Lavax loses 0/24 to Morblass because water beats fire in clashes (0 of 51 shots win). Option: a heavy attack or super tweak that is clash-immune. Needs a SIM_VERSION bump, golden and baseline re-record, `balance:compare`. Also check Morblass's super share (67.6% of damage in this pairing, 800 pm scale) as a cheaper lever. Opus plan first.

## Triage 2026-12-10 (ideas-triage-close-14)

Left open: nothing named clash-immune exists in src/, tools/ or tests/, and no done twin covers it. It stays blocked on the owner wanting the pairing softened; the cheaper lever (Morblass super share) is also untouched. SIM_VERSION is 153 now, so the "122" in the text is the findings' version, not current.

Progress 2026-12-10: dark slice built. LAVAX_CLASH_IMMUNE_ENABLED=false in src/core/data/arcade.ts; arcadeClashSystem takes an optional trailing arg (default the constant) so a Lavax shot wins any clash against another race. Left: flip flag, SIM_VERSION bump, golden/baseline re-record, balance:compare, Morblass super-share lever.

## Decision 2026-12-16

Declined by the owner. The Lavax vs Morblass 0% pairing stays; `LAVAX_CLASH_IMMUNE_ENABLED` stays false. No src/core edit. Removing the dead dark code is a separate S idea only if small and test-safe.
