---
status: done
size: S
added: 2026-11-30
---
# Fix tsc StoredStatus errors in tools/ci/pc-gate.ts

The pc-hourly-gate-fast-base builder saw tsc errors about StoredStatus in tools/ci/pc-gate.ts that also appear without its change (likely from the hourly or red-notice merges). The PC gate stops at lint first, so typecheck has not been reached yet. Reproduce with the repo typecheck (pnpm typecheck, run on the PC lane via the router or pc:gate, not the Mac), fix types in tools/ci/pc-gate.ts (and pc-gate-logic.ts if needed), no behaviour change.

Files: tools/ci/pc-gate.ts, tools/ci/pc-gate-logic.ts. Acceptance: tsc clean on tools/ci; tests/repo/pc-gate*.test.ts pass. No src/core. No laptop gates.
