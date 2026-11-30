---
status: done
added: 2026-11-30
---

# pc:gate status: a job log that ends without a summary is a recorded cause

Jobs 740733 (c35266d) and cce9be (db6d167) were collected red, but `gpu:log` for cce9be ends mid-line inside the `core` vitest project with no summary line, so neither the stage tail nor a failing test could be named.

Goal: when `stageOutputTail` (tools/ci/pc-gate-logic.ts) finds no failing-test line and no summary line, `pc:gate status` prints `log ended without summary after <last non-empty line>` plus the job's exit code and elapsed seconds, so the red always carries a cause.
Files: tools/ci/pc-gate-logic.ts, tests/repo/pc-gate-stage-tail.test.ts. Tests: a truncated log fixture fails without the change. Sim: no.
Also check whether the job wrapper kills vitest on a timeout or the PC log is cut by the fetch; record the answer in the idea.

Done: `analyzeFailure` sets `noSummary` (`log ended without summary after <last line>; exit N, elapsed S s`, elapsed from gate-summary.json, `?` without it) and `failureLines` prints it. Wrapper-vs-fetch question not investigated (no PC access in this slice).
