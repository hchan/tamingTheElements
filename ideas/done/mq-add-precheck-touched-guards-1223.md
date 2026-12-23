---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: chore
---
# mq-add precheck runs the touched tests/repo guards

Four rows rolled back on 2026-12-23 for guards that run in seconds (touched-specs orphan count, dev-url-switches-doc, e2e-inline-raf-guard stale allowlist, e2e-durations srcTests sync). mq-add should run the guards mapped to the branch's changed files (guards-for-files) before queueing and refuse on red, so a row does not wait hours in the queue to fail. Test: tests/repo case with a branch that breaks one guard.

## Outcome

mq-add runs the touched tests/repo guards plus four always-run ones (60 s cap, rc 84, MQ_ADD_SKIP_GUARDS=1 skips). Pure part pinned by tests/repo/mq-add-guards-precheck.test.ts.
