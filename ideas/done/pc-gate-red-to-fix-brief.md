---
status: done
added: 2026-11-30
size: S
sim: no
---
# PC gate: red becomes a ready-to-launch fix brief

Parent: [hourly-pc-gate-and-e2e-comms](hourly-pc-gate-and-e2e-comms.md).

## Goal
When the PC gate goes red, write a fix brief to a file the coordinator reads (for example `~/claudetmp/pc-gate-red-brief.md`, path from one constant). The brief holds: failing specs/files with file:line, run sha, log path, suspect commit range (last green sha..red sha, `git log --oneline`), and the instruction to re-run the same failing specs plus `gate:commit` on merged main (CLAUDE.md "Fix means verified on main", cap 3 rounds). After a fix merges, force an immediate re-gate: the next tick submits even inside the hourly gap (red state already bypasses the gap; the merged sha must not be swallowed by the unchanged-sha skip while a brief is open). The brief is removed when the gate turns green.

## Files
tools/ci/pc-gate.ts, tools/ci/pc-gate-red-brief.ts (new, pure builder of the brief text from status plus git range), tests/repo/pc-gate-red-brief.test.ts (new)

## Test that fails without the change
A red status fixture yields a brief containing the specs with file:line, both shas, the log path and the verify-on-main instruction; a merge after red makes decide() return 'run' even 5 min after the last submit; a green status removes the brief.

## Acceptance
Tests pass; pc-gate-cadence, pc-gate-behind-main, pc-gate-supersede still green. No package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After e2e-result-contract (failure data shape) and pc-gate-freeze-first-red (same pc-gate files, serial).

## Scope from the PC-to-Mac plan
(`.scratch/pc-to-mac-comms-plan.md` section 5 brief 8, decided 2026-11-30; this replaces the Files list above.)
- Files: tools/ci/red-notices.ts plus its test. The brief is built from the PcRun ledger row (see [pc-run-record](../done/pc-run-record.md), [pc-run-ledger](../done/pc-run-ledger.md)), not from a new pc-gate.ts hook.
- The brief carries runId, failing file:line, log path and the suspect range (lastGreenSha..sha); written once per runId (`briefSlug` on the row).
- The re-gate after a fix is its own slice: [pc-gate-regate-after-fix](../done/pc-gate-regate-after-fix.md). Drop that part from this one.
- Depends on pc-run-record and pc-run-ledger (and e2e-result-contract for e2e codes).
Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md).
- Files: tools/ci/red-notices.ts plus its test. The brief is built from the PcRun ledger row (see [pc-run-record](../done/pc-run-record.md), [pc-run-ledger](../brainstorm/pc-run-ledger.md)), not from a new pc-gate.ts hook.
- The re-gate after a fix is its own slice: [pc-gate-regate-after-fix](../brainstorm/pc-gate-regate-after-fix.md). Drop that part from this one.
