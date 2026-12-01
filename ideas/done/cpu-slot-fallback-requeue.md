---
status: done
added: 2026-12-01
sim: no
size: S
---

# cpu-slot fallback: record and offer a low-priority re-queue

When `gate:commit` ends in the cpu-slot capped-wait fallback ("NOT a full gate:commit"), builders are left to loop or the coordinator has to notice. Record the fallback in the builder result and offer a one-command low-priority re-queue to run the full gate when load drops.

Test: a fallback exit leaves a marker file that the next full `gate:commit` run clears. Related done ideas: cpu-slot-fallback-not-a-gate, gate-cpu-fallback-pass-label, builder-result-gate-skip-reason.
