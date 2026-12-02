---
status: done
added: 2026-12-01
source: scout-c4-refill3
---

# Corrupt nightly-fix-status.json is silent in the morning report

`readFixStatus` (tools/ci/nightly-fix-state.ts) maps corrupt JSON and a wrong schema to `undefined`, the same as "no fix run". Traced consumer: `report()` in tools/ci/nightly-fix.ts passes it to `morningReport`, which then omits the fix section and names no cause (the head falls back to "nightly e2e is ..."). The claim holds.

Fix: `fixStatusProblem(dir)` returns a message naming the file when it exists but is unreadable or has the wrong schema; `report()` adds a `FIX STATUS UNREADABLE: <file> ...` line right under the headline. Rule: unreadable must surface as unknown/red with the file named, never as no run.
