---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---
# The Charge cooldown message browser test is steady on a loaded PC

In the full run on 9561c99c02 the test "a Charge press that does nothing says why" failed once and passed on retry.
The server test "H: with TTE_E2E_HOLD_FRONT a request during the preview restart" failed once under load.

## Goal

- Find why the Charge cooldown line was not read from the live region, and fix the cause (game or test).
- A change to `src/game/hud/hud-combo.ts` also selects `tests/e2e/tutorial.spec.ts`.
- The server test accounts for a legitimate preview port move, and an unexplained extra start still fails.

## Files

- `tests/e2e/arcade-charge.spec.ts`
- `tools/ci/touched-specs.json`
- `tests/repo/touched-specs.test.ts`
- `tests/repo/e2e-server.test.ts`
- `tools/ci/e2e-server.ts`

## Progress

- Claimed; before-change repeat run queued on the PC.

## Outcome
