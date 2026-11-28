---
status: done
added: 2026-11-28
---

# Versus abilities dom test: use real hero data

## Goal
Rewrite the versus abilities dom test to build its fixtures from real hero data (the roster tables) instead of hand-made stubs.

## Why
Stubbed data lets the test pass while the real roster diverges.

## Size
Small (one dom test).

## Sim-blocked
no

## Shared files
None.

## Shipped
2026-11-28: src/ui/screens/arcade-versus-abilities.dom.test.ts renders the Versus picker for every real non-void hero (CHARACTERS) and checks the slot card chips against the roster ability ids, ABILITY_NAMES and ALL_ABILITIES kinds, plus no Classic/Arcade/ruleset/Capture words.
