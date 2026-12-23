---
status: done
added: 2026-12-23
sim: no
size: S
priority: low
class: chore
---
# Cap merge-queue process lines in tick output

`pgrep -fl merge-queue` in the coordinator tick printed a vitest command line with hundreds of test paths (31 KB) on 2026-12-23. Wherever tick tooling lists merge-queue processes (`coord:tick`, `coord:show`, the tick prompt), print pid plus the first 120 characters.

## Outcome

No coord tooling code lists merge-queue processes; the only listing was the bare `pgrep -fl merge-queue` in docs/OPTIMISTIC-CI.md. Added tools/ci/pgrep-capped.ts (pid plus the first 120 characters per line) and pointed the doc at it. Test: tests/repo/pgrep-capped.test.ts (fails on old main: no helper, doc has the bare pgrep).
