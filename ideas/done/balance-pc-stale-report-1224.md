---
status: done
priority: medium
class: bug
added: 2026-12-24
parent: ai-hyper-chain-flip-1224
sim: no
size: S
---

# The PC balance route never shows another run's report

## Problem

On 2026-12-24 eight `balance:compare --pc` jobs exited 2 (unequal seeds refused) without playing a match. The route then fetched `.scratch/balance/report.json`, left on the PC by an older 1v1 run, and printed its table as the result of each job. The route also refused `--allow-seed-mismatch`, the flag the error message recommends.

## Proposed fix

Give each job its own report file, show a result only when the job exits 0 or 1, and pass `--allow-seed-mismatch` through. Files: `tools/ci/balance-pc.ts`, `tests/repo/balance-pc.test.ts`.

## Outcome

Done as proposed. A job that ends with any other code prints `no comparison ran` with its exit code and log path, and records nothing. Tests: `tests/repo/balance-pc.test.ts` (`the fetched report`, and the `--allow-seed-mismatch` case).
