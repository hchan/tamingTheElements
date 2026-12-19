---
status: done
added: 2026-12-17
priority: low
---

# mq-add-print-queue-line-number

Goal: mq-add.sh prints the appended row's line number and the queue depth with the oldest row's age.

Why: it prints "position N" and the numbers repeat, so the position is not usable.

Acceptance: output shows "row L of D, oldest Xm" with L unique per append; test pins the format.
