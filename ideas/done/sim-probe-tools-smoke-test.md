---
status: done
added: 2026-11-30
sim: no
size: S
---
# Sim probe tools: static import smoke test

## Goal
The probe scripts in tools/sim (stun-lock, footsie-probe, wall-pin-probe, hazard-dodge-probe, move-probe, stalemate-probe, boss-probe, ai-duel) are not run by any test, so a moved or renamed module breaks them silently. Check statically that every relative import resolves.

## Files
- tests/repo/sim-probe-imports.test.ts (new; no execution, no src/core edits)

## Acceptance
- Test passes; breaking one import makes it fail.
- typecheck and eslint on the file are green.
