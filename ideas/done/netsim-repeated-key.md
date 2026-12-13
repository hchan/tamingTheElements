---
status: done
added: 2026-12-13
priority: low
---

# parseNetsim accepts a repeated key

`parseNetsim` in `src/game/net/netsim.ts` (lines 24-27) writes each part into `cfg[k]` without checking for a repeat, so `lat:10,lat:20` gives `lat: 20`, while the doc (line 20) says malformed values give undefined. Dev and test builds only. Unconfirmed by running.

## Brief
- files: `src/game/net/netsim.ts`, `src/game/net/netsim.test.ts`
- goal: keep a `seen` set and return undefined on a repeated key.
- test: add `'lat:10,lat:20'` and `'seed:1,seed:2'` to the bad inputs at test line 37; confirm they fail first.
- acceptance: new cases return undefined, valid inputs unchanged.
- sim: no. size: XS.

## Fix
Confirmed by test (lat:10,lat:20 gave lat 20). parseNetsim now keeps a seen set and returns undefined on a repeated key: src/game/net/netsim.ts, tests in src/game/net/netsim.test.ts.
