---
status: done
added: 2026-12-20
sim: no
size: S
priority: medium
---

# PC check status file per branch and `pnpm pc:checks`

`check:pc` and the `check:builder` PC path write `<main checkout>/.scratch/pc-checks/<branch>.json` (branch, sha, jobId, submittedAt, state queued|running|green|red|exit94|exit95, exitCode, ranOnLine), derived from the lines they already print. `pnpm pc:checks` (read-only) prints one line per branch: branch, sha7, state, age in minutes, and `STALE-QUEUED` when queued over 30 minutes. Code: `tools/ci/pc-checks-status.ts`; test: `tests/repo/pc-checks-status.test.ts`.

Follow-ups: show the list in `coord:tick`; prune files of merged branches.

## Outcome

Built: check:pc and check:builder write a per-branch PC status file (tools/ci/pc-checks-status.ts); `pnpm pc:checks` lists them; test tests/repo/pc-checks-status.test.ts.
