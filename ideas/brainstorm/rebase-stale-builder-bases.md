---
status: idea
added: 2026-11-29
sim: no
size: S
---

# Rebase stale builder bases

Builders' branches cut from an old base (30564f3f9) show reds already fixed on main (e.g. Training dom tests). Have `mq-add` or the agent briefs rebase/reset the branch onto main first (WP step 0 does this by hand today).
