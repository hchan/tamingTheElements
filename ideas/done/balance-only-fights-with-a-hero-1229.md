---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
---
# Balance runs can play only the fights with some heroes

## Goal

After a change to one hero, the 2v2 balance run took about 80 minutes on the Mac, although only the fights that include the
changed hero can have changed. Add a report-only option `--heroes <slug[,slug...]>` to `tools/sim/balance.ts` that plays only
those fights, with the same pairings, sides and seeds as the full run.

## Files

- `tools/sim/balance.ts`
- `tools/sim/balance-heroes.ts`
- `tools/sim/run-match-tournament.ts`
- `tools/sim/run-match-types.ts`
- `tools/sim/run-match-sim.ts`
- `tests/repo/balance-heroes.test.ts`
- `docs/BALANCE.md`

## Acceptance

- A kept fight is bit-identical to the one in the full run, for team sizes 1, 2 and 3.
- The listed heroes' win rates equal the full run's; no other hero's rate is printed.
- `--record`, `--seed-range`, `--counts-out`, unknown heroes and the PC route are refused with a message.
- Output without the option is unchanged.

## Outcome

`tools/sim/balance.ts --heroes` plays 23, 45 and 66 of the 276 pairings for one hero at 1v1, 2v2 and 3v3. Test:
`tests/repo/balance-heroes.test.ts`; how to run it: docs/BALANCE.md "Only the fights with some heroes". Not built: passing
the option through `balance:compare` or `balance:pc` (both refuse it), and combining with an earlier full report (reports
hold no results by pairing). The time saved was not measured; by match count the 2v2 run is about a sixth of the full one.
