---
status: idea
added: 2026-12-22
priority: low
size: S
sim: no
class: process
---

# pc:gate tick shows builder jobs as "unknown"

`pnpm pc:gate tick` prints "unknown" for PC gate jobs that builders submitted through check:builder or check:pc. Label them by branch and sha from the job metadata. Test in tests/repo.
