---
status: idea
added: 2026-11-28
---

# Delete the menu team-radio spec and its tools/ci entries

## Goal
Delete the obsolete menu team-radio e2e spec and remove its entries from tools/ci (known-red, durations, route lists), so no tool references a missing file.

## Why
The team radio no longer exists in the menu. The spec is dead weight and a recurring red.

## Size
Small (delete one spec, trim JSON entries).

## Sim-blocked
no

## Shared files
`tools/ci/known-red.json` and other tools/ci data files (shared).
