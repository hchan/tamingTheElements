---
status: done
added: 2026-12-01
---
# Resting text: pin the one-hour boundary

## Problem
`friendlyMessage` in src/game/net/ws/failure-text.ts switches the resting wording from minutes to hours at `sec >= 3600`. Tests cover 5, 600 and 7200 s only, so changing `>=` to `>` (3600 s would read "60 min") passes unnoticed.

## Proposed fix
Add a boundary test: 3599 s reads "about 60 min" (rounded minutes), 3600 s reads "about 1 h".

## Test
src/game/net/ws/failure-text.test.ts; mutation `>=` to `>` must fail it.
