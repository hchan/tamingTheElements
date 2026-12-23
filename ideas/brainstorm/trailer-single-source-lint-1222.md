---
status: idea
added: 2026-12-22
priority: medium
size: S
sim: no
class: process
---

# One TRAILER constant for tools/ci commit messages

mq-auto-merge-main.ts wrote the Co-Authored-By email literally, and the no-host-literals test reverted it (rc21). Make every tools/ci commit import `TRAILER` from tools/ci/merge-queue-args.ts, and add a lint or tests/repo check that fails on a literal noreply email in tools/.
