---
status: done
added: 2026-11-30
size: S
sim: no
---
# Repoint dangling links in hourly-pc-gate-and-e2e-comms

tests/repo/ideas-links.test.ts fails on main: ideas/brainstorm/hourly-pc-gate-and-e2e-comms.md links to e2e-result-contract, docs-cadence-table-optimistic-ci, pc-gate-hourly-cadence, check-builder-pc-only, docs-gpu-pc-cadence-link and docs-claude-md-cadence-link, all now in ideas/done. Repoint them to ../done/<slug>.md (or run pnpm idea:move on the parent when its slices are done). Seen in the PC gate:fast run raw-20261201-035332-unit-9b5699 (not caused by e2e-exit-table-doc-test).

## Files
ideas/brainstorm/hourly-pc-gate-and-e2e-comms.md

## Acceptance
tests/repo/ideas-links.test.ts green.
