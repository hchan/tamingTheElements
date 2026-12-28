---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---
# The Charge message and held-request server tests are steady, and a combo counter change runs the tutorial spec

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
- `tests/repo/fixtures/fake-vite.cjs`
- `tools/ci/e2e-server.ts`

## Progress

- Before and after repeat runs done on the PC; all three changes committed.

## Outcome

- `tests/e2e/arcade-charge.spec.ts` reads every line the live regions held. A region keeps only the latest line, and under
  `fastAnnounce` a waiting "You are burning." replaced the refusal 50 ms later. Test fault: the real game waits 1.5 s and also
  shows the on-screen notice. PC, ten repeats, no retries: before 14 passed, 6 failed; after 20 passed, 0 failed (10 skipped by
  the daily rotation in both). The full run's own text (empty polite region, "Fight!" still up) was not reproduced.
- `tests/repo/touched-specs.test.ts` pins that a `hud-combo.ts` change selects the tutorial spec.
- `tests/repo/e2e-server.test.ts` allows one extra preview start per logged port move and no other. A forced busy port and a
  slow restart both gave "expected 3 to be 2" on the old test; which one happened under load is unknown. No double restart was
  found in the supervisor.
