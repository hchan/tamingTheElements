---
status: done
added: 2026-12-17
sim: no
priority: medium
---
# resubmit-gate prints the failing test names on a test-step red

Goal: when the PC gate wrapper ends rc=1 on the test step, its last lines name the failing test files and titles (parsed from the job log's vitest summary), not just `FAIL test 404 s`. Why: 2026-12-17 branch a7e6c and a2375 reds needed a log dig; the cause of a2375 is still unproven. Test: tests/repo case feeding a stub vitest log to the parser. Files: tools/ci/resubmit-gate.sh (or a small parser under tools/ci), no src.

Open 2026-12-19: tools/ci/gate-failing-tests.ts parser is on main but the in-repo tools/ci/resubmit-gate.sh does not call it; only the out-of-repo ~/claudetmp/resubmit-gate.sh does.
Closed: 2026-12-19, tools/ci/resubmit-gate.sh appends up to 10 `  failing: file > title` lines (via gate-failing-tests.ts) to the log on a red run; tests/repo/resubmit-gate.test.ts.
