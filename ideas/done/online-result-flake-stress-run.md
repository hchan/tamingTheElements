---
title: Stress run of online-result.spec.ts (20 repeats on the PC)
status: done
priority: high
added: 2026-12-15
---

Slice of red-online-result-agreed / red-online-result-stress: 20-repeat `pnpm e2e:flake` of
tests/e2e/online-result.spec.ts after nightly red online-result:166. Earlier 3 of 3 passed;
the stress run was blocked by a PC outage (exit 94).

## Findings

Measurement 2026-12-15/16 (`pnpm e2e:flake --repeat 20 -- tests/e2e/online-result.spec.ts`, whole spec x20 = 180 tests, PC full lane, 186 min):
- The nightly red target, `online-result.spec.ts:166` "both pages end a short match and the relay records it agreed": 20 of 20 passed. Not reproduced in 3 + 20 runs; classified load-flaky in the full run, no fix possible without a repro.
- Side finding: `online-result.spec.ts:192` "Play again starts a second agreed match" failed 1 of 20 (repeat19): afterEach `expect(errors).toEqual([])` got one page error `Cannot read properties of undefined (reading 'destroy')` (no stack: collectErrors keeps only `e.message`). 179 passed, 1 failed. Likely a Phaser/arena teardown on Play again (online-quick.ts dropMatch/destroyGame path). Follow-up: online-result-play-again-destroy-pageerror.
e2e ran on: PC (queue job raw-20261216-044243-full-38e0a5, full lane, sha aea35fd = snapshot of HEAD 9dffc3f plus the idea file, 2026-12-16T00:39-08:00) -> exit 2 (the flake tool also logged "no JSON report produced", its report fetch failed; counts come from the playwright output). Results: .scratch/remote-e2e/20261216-044243-full-38e0a5/.
