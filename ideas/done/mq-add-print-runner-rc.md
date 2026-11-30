---
status: done
added: 2026-11-30
---

# mq-add-print-runner-rc

`mq-add` should wait briefly after queuing and print the runner's rc for the branch, so the coordinator sees at once whether the merge was taken.

Done: tests/repo/mq-add-rc-report.test.ts pins the runner rc report.
