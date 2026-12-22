---
status: idea
added: 2026-12-21
priority: low
size: S
sim: no
class: process
blocked-by: worktree-agent-a70de1c2ea749b7ee (mq-row-timings, queued)
---

# mq-time end line for rows that wait or retry

The new mq-time lines (mq-runner-row-timings-1221) print a start line on every pass of a row that keeps waiting (rc 6, 13, 17) or is retried after an auto-heal, but no end line. Print an end line with total and the rc on those paths too. Test: a fake waiting row prints matched start and end lines.
