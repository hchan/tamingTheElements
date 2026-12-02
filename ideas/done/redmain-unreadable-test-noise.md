---
status: done
added: 2026-12-01
---
# redmain-unreadable-test-noise

## Problem
`gate:fast` output carries two `RED redmain:fix redmain-status.json unreadable ...` lines while exiting 0. They come from `unreadable()` in tools/ci/redmain-fix.ts, triggered by the corrupt-status case in tests/repo/redmain-fix.test.ts. A RED line that is only test noise trains readers to ignore real RED lines.

## Proposed fix
In that test, spy on `process.stderr.write` so the RED line never reaches the runner, and assert it is emitted. The production RED line stays unchanged.

## Test
The same test asserts exactly two lines matching `^RED redmain:fix redmain-status.json unreadable: `; it fails if the emit in redmain-fix.ts is removed.
