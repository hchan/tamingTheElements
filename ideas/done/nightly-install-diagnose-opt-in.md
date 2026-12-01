---
status: done
added: 2026-11-30
sim: no
size: S
---
# nightly-install-diagnose-opt-in

Problem: `pnpm nightly:install` now also installs the 05:00 diagnose agent because it is in JOBS.
Evidence: nightly-install builder report 2026-11-30.
Proposed change: decide opt-in flag (e.g. --with-diagnose) vs default install; document the choice and test the JOBS selection.

## Findings / decision (2026-11-30)
Decided default install, not opt-in: the 05:00 slot is the second pusher and coordinator-loop rules 1, 7, 8 rely on it. Documented at JOBS in tools/ci/nightly-install.ts; test pins it.
