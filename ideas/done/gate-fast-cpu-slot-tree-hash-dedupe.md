---
status: done
added: 2026-11-29
sim: no
size: M
---

# gate:fast: skip or share a run when the tree hash already passed

Second half of [gate-fast-cpu-slot-stall-dedupe](../brainstorm/gate-fast-cpu-slot-stall-dedupe.md). Half 1 (cpu-slot prints queue position, waited seconds and reason) is done. Still open: key a `gate:fast` run by tree hash (or HEAD sha plus changed-file list). If that key already passed, skip the run and print the earlier result; if it is queued or running, wait for it and reuse its result instead of taking another cpu-slot. Do not raise `TTE_CPU_SLOTS`. Needs: a stamp store keyed by tree hash (as `gate:push` stamps do), a test that a second identical request takes no slot, and invalidation when the working tree is dirty. Related: `gate-fast-builder-cpu-slot`, `gate-fast-exit-75-cpu-slot-builders`.
