---
status: done
priority: medium
added: 2026-12-24
parent: mvc-team-meter-and-dhc
sim: no
size: S
---

# The PC balance route forwards the measurement overrides

## Problem

`balance:pc` built its remote command without `TTE_SIM_FLAGS` or `TTE_AI_KNOBS`. A 2v2 or long `balance:compare` is routed to the PC, so a forced measurement silently played the defaults.

## Proposed fix

Validate both on the Mac and pass them, normalized, in the PC command. Files: `tools/ci/balance-pc.ts`, `tests/repo/balance-pc.test.ts`.

## Outcome

Done 2026-12-24. Both overrides reach the PC job and are named in the submit line. An unknown name, or `--record` with an override, exits 2 before any submit. Test: `tests/repo/balance-pc.test.ts`.
