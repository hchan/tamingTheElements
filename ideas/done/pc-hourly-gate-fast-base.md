---
status: done
merge: 15354ef46
size: S
added: 2026-11-30
---
# Hourly gate:fast base ref on the PC detached checkout

The hourly gate:fast (pc-hourly-gate-fast) runs on a detached checkout of main's sha, so 'affected tests' may diff against nothing and run almost nothing. Find how gate:fast picks its base (tools/ci/gate.ts or gate-pure.ts), make the PC job pass an explicit base (previous green sha from pc-gate history), and write a per-file summary so a red hourly lists failed files. Files: tools/ci/pc-job.ts, tools/ci/gate-pure.ts, tests/repo/pc-job.test.ts. Acceptance: rendered job script passes the base; a red hourly records failed files.

No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: coordinator follow-up filing 2026-11-30.
