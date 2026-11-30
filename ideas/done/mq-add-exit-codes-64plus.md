---
status: done
added: 2026-11-30
sim: no | size: small
---

# mq-add refusal exit codes move to 64+

`tools/ci/mq-add.ts` refusals used 2-6, overlapping the runner rc table in `tools/ci/mq-rc.ts` (5 markers, 6 merge lock, 4 conflict, 3 skipped, 2 usage), so a caller could not tell a refusal from a runner result. Move them to 64+ as documented constants in `mq-rc.ts` (one source) and add a test that no mq-add code collides with the runner table.
