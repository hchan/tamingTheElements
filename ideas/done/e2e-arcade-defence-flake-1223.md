---
status: done
added: 2026-12-23
priority: medium
sim: no
class: bug
---

# arcade-defence spec flakes under load: guard-break line read from the live region (e2e-arcade-defence-flake-1223)

tests/e2e/arcade-defence.spec.ts passed only on retry in 3 of the last 5 full important PC runs and failed once ("a guard break is
spoken", run raw-20261223-005819-full-a6210a). Open P2 in tools/ci/known-red.json (watch: ideas/brainstorm/e2e-load-flakes-watch-1222.md).
Suspected race: with fastAnnounce the "Your guard broke." line is replaced in the live region by a later line before the poll sees it;
assert on `__TTE__.announcer.history()` instead (ideas/done/e2e-announcer-history-1221.md).

## Outcome

tests/e2e/arcade-defence.spec.ts ("Arcade Versus: Q guards and E dashes ... a guard break is spoken") now polls
`__TTE__.announcer.history()` (one frame per poll, 10 s) for "Your guard broke." instead of a live-region snapshot, which a later
announcer line could replace. Expect count unchanged (the `live` helper is gone, no expect removed).

Repeat proof on the PC, `pnpm e2e:flake -- --repeat 10 tests/e2e/arcade-defence.spec.ts` (5 tests x 10):
- before (main): 50 passed, 0 failed; e2e ran on: PC (queue job raw-20261223-105958-short-620872, short lane, load1 avg 10.8). Green, so the flake did not reproduce: the change is unproven by this run.
- after: 50 passed, 0 failed; e2e ran on: PC (queue job raw-20261223-110911-short-53177a, short lane, load1 avg 15.4, max 19).
Both runs exit 2 only because the router could not fetch the JSON summary (Playwright status 0).
Closing the known-red entry stays with ideas/brainstorm/e2e-load-flakes-watch-1222.md.
