---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---
# Claude rules and skills drift check (2026-12-17)

Checked every `tools/` path, `pnpm` script, `TTE_*` variable, doc link, skill flag and the numeric constants of `.claude/rules/*.md` and `.claude/skills/*/SKILL.md` against the repo. All paths, scripts, flags and exit-code tables matched except one.

- Fixed: `gpu-pc.md` said the gate-pending marker holds the unit lane "up to 40 min"; `PENDING_FRESH_MIN` in `tools/ci/pc-job.ts` is 45.
- Pinned by `tests/repo/claude-rules-drift-1217.test.ts` (marker age, gpu exit codes, gate-commits skill flags).
- Not checked: prose claims in `coordinator-loop.md` beyond the pacing, load, pool-target and wait-until numbers (all matched).

Closed 2026-12-19: shipped in defb57e7a
