---
status: done
class: process
added: 2026-12-20
priority: medium
---

# Changes to tools/ci/mq-add* run the mq-add test files in check:pc

Source: the coordinator, 2026-12-20 tick efficiency lines.

A change to mq-add.sh reached the queue with mq-add-guard.test.ts red (2026-12-20, rc=21). Make the related-test selection of `check:pc` always include tests/repo/mq-add-*.test.ts when any tools/ci/mq-add* file changes.

files: tools/ci/check-pc.ts (related-test selection) and a test. acceptance: a diff touching mq-add.sh selects the mq-add tests.

## Outcome

Done in tools/ci/check-pc.ts (mqAddTests); test: tests/repo/check-pc.test.ts "a diff touching tools/ci/mq-add* selects the mq-add tests".
