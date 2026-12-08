---
status: done
added: 2026-11-28
---

# Nightly collect failure detail in the status file

The fix-loop preflight now writes a redacted `preflightTail` (slice 2 of nightly-red-self-heal). `nightly:collect` (tools/ci/nightly-e2e.ts) still records only a state and short note when it fails; add the same redacted stderr tail (last 12 lines, `scrub`) to its status JSON and to `pnpm nightly:status`. Test: a failing collect child leaves the tail in the file.

Shipped: a collect with no results stores the last 12 redacted stderr lines as `collectTail` in nightly-status.json; `nightly:status` prints them (old files validate unchanged).
