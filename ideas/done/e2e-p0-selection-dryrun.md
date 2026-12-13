---
status: done
size: S
added: 2026-11-29
---
# P0 + @smoke selection and budget (dry run)

New tools/ci/e2e-p0.ts: pure p0Grep(tiers) builds one Playwright grep for @smoke plus P0 file names; estimateSec() reads e2e-durations.json; --dry-run prints regex, files, test count, estimate and whether it fits 60 min. New tests/repo/e2e-p0.test.ts. No package.json change.

Acceptance: every P0 file and @smoke match, a P2 file does not; estimate about 380-520 s.
No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: planner brief S6 (owner 2026-11-29 offload plan).
