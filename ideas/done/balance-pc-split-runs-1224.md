---
status: done
added: 2026-12-24
sim: no
size: S
priority: medium
---

# balance:pc splits a large run into chunks that fit the PC unit lane

Measured 2026-12-24: a `pnpm balance:pc` 2v2 run with the hyperChain AI knob and many seeds was killed by the unit lane's 25 min hard limit at 1478 s and returned nothing. `balance:pc` must not submit a run that cannot finish: add a seed-chunk option (chunks of about 15 min, merged from counts, resumable), and refuse or warn when the requested seed count is likely over the limit.

## Outcome (2026-12-24)

`balance:pc` estimates a run before submitting (slowest recorded timings; `--sec-per-match S` replaces them), refuses one likely over `LANES.unit.hardSec` and warns close to it. `--chunk-seeds N|auto` plays seed ranges (`balance.ts --seed-range FROM:COUNT --counts-out`, `seedFrom` in the tournament) as one job each, merges the counts, keeps finished chunks and resumes; a failed chunk is named and no partial report is written. Tests: `tests/repo/balance-pc-chunks.test.ts` (sizing, guard, merge equal to the unsplit sim, failure, resume, timeout), `tests/repo/balance-pc.test.ts`. Local proof (classic, 2 seeds, 2 chunks): the merged report was byte-identical to the unsplit `--out` file. Not run on the PC. `balance:compare` does not take `--chunk-seeds`.
