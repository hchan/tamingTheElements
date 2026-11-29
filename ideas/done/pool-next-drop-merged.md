---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
---

# pool:check --next hides merged candidates

`pool:check --next` should hide candidates whose slug has a merge commit on main or a file in `ideas/done`, so the coordinator stops probing exit-10 slugs one by one.
