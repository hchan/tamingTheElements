---
status: done
class: process
added: 2026-12-20
priority: medium
---

# check:pc prints its job id, queue position and a final exit line

Source: the coordinator, 2026-12-20 tick efficiency lines.

Tonight `check:pc` logs were silent for 40+ minutes and a log with no exit line looked the same as a stuck job. Print the job id on submit, "queued behind N" while waiting, and a final `check:pc ran on: ... -> exit N` line always (also for exit 94/95).

files: tools/ci/check-pc.ts and a test. acceptance: a fake queue prints position lines and the final line.

## Outcome

Done in tools/ci/check-pc.ts; test: tests/repo/check-pc.test.ts "prints the job id, a waiting line with the queue position and a final exit line" and "ends with a ran-on line for exit 94".
