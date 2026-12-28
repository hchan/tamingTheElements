---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
---
# Help has the words for the Run change and shows them only when its switches are on

## Goal

The Run change (idea `run-boost-and-stun-break-1227`) is built and switched off. Help gets its words now, so they appear by
themselves when `experimentalRunBoost` or `experimentalRunStunBreak` is switched on in `DEFAULT_SIM_FLAGS`, and Help reads
exactly as before while they are off.

## Files

- `src/ui/screens/help-guide.ts`
- `src/ui/screens/help-run-lessons.test.ts`
- `docs/FUN-DESIGN.md`

## Progress

- DONE slice: both Help texts, one per flag, and `docs/FUN-DESIGN.md` 2.29

## Outcome

Help has the words for both halves of the Run change and hides them while the change is off, as it is now: it reads as
before. Each flag shows only its own words. `src/ui/screens/help-run-lessons.test.ts` covers both off, each alone, both
on, and the words appearing when the defaults are switched on. No picture was taken.

The words appear only if the change is switched on in `DEFAULT_SIM_FLAGS`; a match setup that sets the flags itself would
leave Help unchanged. "Press Run to break free" does not say that Run must be ready: a press during its cooldown does
nothing, and so does one made while guarding, held by crowd control or in the hero's own recovery.
