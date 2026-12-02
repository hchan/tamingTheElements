---
status: done
added: 2026-12-01
sim: no
size: S
---

# coord:show prints redmain status and flags unreadable state files

`pnpm coord:show` never printed `tte-gate/redmain-status.json` although coordinator-loop rule 6 says the coordinator reads it, and a corrupt flake ledger, nightly-status.json or cpu-slot dir read as all-clear (`no flake data`, `(no nightly status)`, `holders 0, waiting 0`).

Fix in `tools/ci/coord-state.ts`: add a `== redmain ==` block (state, tested sha, rounds, reason, age; `(none)` when missing) and print `UNREADABLE: <msg>` for files that exist but fail to read or parse, keeping the missing-file texts. Test in `tests/repo/coord-state.test.ts`.
