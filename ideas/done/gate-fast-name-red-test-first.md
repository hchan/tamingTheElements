---
status: done
added: 2026-11-29
sim: no
---

# gate:fast and gate:commit name the red test files first

When a gate fails, the failing test file names are buried in the run output.

Do next: make `gate:fast` and `gate:commit` (tools/ci/gate.ts) print the failing test file names at the top of the output (a short "RED:" list), then the full log. Acceptance: a gate run with one failing spec lists that file first, with a test of the summary formatter.

Done 2026-11-29 (gate-red-first): tools/ci/gate-red.ts (`parseRedFiles`, `redBlock`) is printed by gate-fast.ts and gate.ts (concurrent lint+test output) before the full log; tests/repo/gate-red.test.ts pins the parser. Standalone later steps (test:dom, ...) still stream unparsed.
