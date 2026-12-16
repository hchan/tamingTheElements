---
status: done
added: 2026-12-16
sim: no
priority: medium
---
# mq-add prints a confirmation line

`tools/ci/mq-add.sh` printed nothing on success, so builders could not confirm the queueing. It now prints
`mq-add: queued <branch> (position N, row: <subject>)`; a failed append exits 1 with a stderr message.
Test: tests/repo/claudetmp-scripts.test.ts. wp-implementer.md names the line as the proof.
