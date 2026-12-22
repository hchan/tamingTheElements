---
status: done
class: process
added: 2026-12-20
priority: low
---

# mq-add prints the merge freeze state when it queues a branch

Source: the coordinator, 2026-12-20 tick efficiency lines.

During the nightly window (22:30-07:00) merges are held with `freeze rc=13` and the queued branch retries every 120 s. `mq-add` should say so at queue time ("merges frozen until 07:00; only --fix merges land") so a held row is not read as stuck.

files: tools/ci/mq-add.sh and a test. acceptance: during a frozen window the message appears.

## Outcome

mq-add.sh runs tools/ci/mq-freeze-note.ts after the queued line; it prints the freeze message in the 22:30-07:00 window or under a PC gate freeze; tests/repo/mq-add-freeze-note.test.ts.
