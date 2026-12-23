---
status: idea
added: 2026-12-23
sim: no
size: S
priority: low
class: chore
---
# Cap merge-queue process lines in tick output

`pgrep -fl merge-queue` in the coordinator tick printed a vitest command line with hundreds of test paths (31 KB) on 2026-12-23. Wherever tick tooling lists merge-queue processes (`coord:tick`, `coord:show`, the tick prompt), print pid plus the first 120 characters.
