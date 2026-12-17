---
status: done
added: 2026-12-17
priority: medium
---

# mq-add.sh repoints idea links when a branch moves an idea file

Moving an idea with `git mv` leaves `ideas/done/*.md` and `ideas/epics/*.md` links pointing at the old folder, which fails the ideas/links test (rc=7). Today I sed-fix it by hand after each merge. Have the queue (or a pre-queue step) run the repoint for any moved idea.

**Acceptance:** a branch that moves an idea brainstorm to in-progress merges rc=0 with no manual link edit.
