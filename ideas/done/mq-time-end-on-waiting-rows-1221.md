---
status: done
added: 2026-12-21
priority: low
size: S
sim: no
class: process
---

# mq-time end line for rows that wait or retry

The new mq-time lines (mq-runner-row-timings-1221) print a start line on every pass of a row that keeps waiting (rc 6, 13, 17) or is retried after an auto-heal, but no end line. Print an end line with total and the rc on those paths too. Test: a fake waiting row prints matched start and end lines.

## Outcome

endLine takes an optional rc; mq-runner.ts now prints an end line with the rc on the waiting (rc 6, 13, 17) and auto-heal retry paths too. Test: tests/repo/mq-row-timings.test.ts.
