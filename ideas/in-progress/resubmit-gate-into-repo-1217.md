---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Move resubmit-gate.sh into the repo

Copied `~/claudetmp/resubmit-gate.sh` to `tools/ci/resubmit-gate.sh` with a usage line, one retry on exit 75 (cpu-slot wait timeout), the wait used printed, and `tests/repo/resubmit-gate.test.ts`. Documented in docs/OPTIMISTIC-CI.md.
