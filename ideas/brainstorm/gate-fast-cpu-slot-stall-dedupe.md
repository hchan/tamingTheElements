---
status: idea
added: 2026-11-29
sim: no
size: S
---

# gate:fast stalls behind the cpu-slot queue under load; dedupe

Under load several builders run `gate:fast` at once and queue behind `cpu-slot` (default 2 slots), so one gate waits many minutes. Many of them are identical (same tree, same changed files). Idea: key a gate run by tree hash (or HEAD sha plus changed-file list); a second request for a key already queued or running waits for and reuses that result instead of taking another slot. Print queue position and wait time so a stall is visible. Do not raise `TTE_CPU_SLOTS`. Related ideas: `gate-fast-builder-cpu-slot`, `gate-fast-exit-75-cpu-slot-builders`.
