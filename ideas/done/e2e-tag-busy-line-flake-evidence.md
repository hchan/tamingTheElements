---
status: done
priority: medium
added: 2026-12-15
---

# e2e: tag-busy-line.spec.ts:28 flake evidence

Failed once in the full nightly (d8d6dd8): expected "Can't tag right now", received "". Passed 1/1 and 12/12 on the PC short lane.

## Findings
- No trace, log or error-context for the nightly failure exists on the Mac (raw results stay on the PC; nightly:status keeps only the error line). The failing assertion is the last one (BUSY_LINE read, received "").
- Before-fix baseline (PC short lane, --repeat-each=20 --workers=1): 20/20 pass; the flake does not reproduce at 4.8 load. Log: .scratch/e2e-tag-busy-line-flake-evidence/before.log (not committed).
- Cause (inferred, unproven): SwapNotice (src/game/hud/swap-notice.ts) hides the line on the scene's wall clock, NOTICE_MS = 1600. The spec stepped, waited two rAFs and then read in a separate protocol round trip, so one stalled frame or slow hop on a loaded full-suite runner (2 h run) outlives the line. swap-feedback.ts itself has no defect (earlier builder, 4c26797).
- Fix: the spec reads the line in the same page callback as the step plus one rAF (Phaser's loop rAF runs first), so no wall-clock gap sits between show and read.


Remaining: rerun tests/e2e/tag-busy-line.spec.ts (repeat-each) on the PC after merge (6f15aca6b).

## Verification (2026-12-16)
`pnpm e2e -- tests/e2e/tag-busy-line.spec.ts --repeat-each=5` on main 7bf9ee80e (fix 6f15aca6b included): 5/5 passed on the PC short lane (job raw-20261216-084534-short-c1eafc, snapshot sha ed01ea2). Closed.
