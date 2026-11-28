---
status: done
added: 2026-11-28
---

# pool:check --claim requires the idea file on main

## Goal
Make `pool:check --claim` refuse (with a distinct exit code) when the idea file is absent on main. It also reads the idea's Sim-blocked line, so a sim-blocked idea cannot be claimed while the night is NOT PUSHED.

## Why
Claims against missing idea files create ghost claims. The Sim-blocked line is the machine-readable gate for sim-changing briefs.

## Size
Small (pool-check script plus tests).

## Sim-blocked
no

## Shared files
pool-check tooling; the claims file.

## Shipped
2026-11-28: `pool:check --claim` exits 13 when no idea file is on main (in-progress or brainstorm) and 14 when the idea (or a sim brief) is sim-blocked while the sim hold is on (tools/ci/pool-check.ts `ideaGate`).
