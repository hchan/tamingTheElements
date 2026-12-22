---
title: Trim tests/e2e/victory-still.spec.ts by 30% without dropping assertions
status: done
added: 2026-12-21
size: S
sim: no
class: process
priority: high
---

Nightly measured 186 s. Goal: 30% or faster, same assertions.

## Outcome

The ten independent two-round fights now run concurrently (5 lanes, one page each) in a beforeAll prelude; each test asserts on its own finished page. Every assertion is kept (the pre-round request check is recorded before the rounds and asserted in the test).

| | job | spec time | job time | PC load1 avg |
| --- | --- | --- | --- | --- |
| before (3927608) | raw-20261221-153808-short-e055aa | 2.2m (sum of tests 128 s) | 135 s | 9.3 |
| after (764f18a) | raw-20261221-160246-short-f06fee | 52.1 s | 57 s | 10.2 |

Cut: about 60%. Loads within 2x, no re-run needed. Both runs green (10 passed).
