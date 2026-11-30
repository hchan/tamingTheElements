---
status: done
added: 2026-11-29
---
# ko-fx-shot zoom peak flake baseline

`tests/e2e/ko-fx-shot.spec.ts:71` (camera zoom peak) failed then passed in 2 of 3 repeats on the PC on a branch. No main baseline existed.

## Findings
- Baseline on main (0c2d3ad13), PC job 20261130-055702-short-6b293c, `--repeat-each 3`: 17 passed, 1 flaky. Line 71 (zoom peak) failed once with peak 1.0225 (needs > 1.05; KO_PUNCH_ZOOM is 1.12, window 700 ms), passed on retry. So main flakes too; it is not branch-specific.
- Cause (judgement): the punch runs on the render clock for 700 ms; the sampler started after the KO step plus a lazy probe import and its 1 s wall window could start late or hit coarse SwiftShader frames, missing the peak.
- Fix (spec only): arm the sampler before the KO step (probe import warmed first), sample every frame for 3 s, read the peak afterwards. The reduced-motion zoom test uses the same sampler.
- After: same command, PC job 20261130-061118-full-d7afdc, all passed, no flaky (3 repeats only; a bigger repeat would firm this up).

## Progress
- DONE slice: baseline run and sample-robust spec fix

