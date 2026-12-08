---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# Merge queue auto-resolves owed-reruns.json conflicts

Problem: two rerun builders hit rc=4 (conflict) on tools/ci/owed-reruns.json.
Change: merge:queue (or mq-add) takes main's ledger on conflict and re-applies `owed-reruns.ts remove <spec>` for entries the branch deleted, then continues. Test with two branches removing different specs.
Files: the merge-queue and mq-add scripts, tools/ci/owed-reruns.ts, a test.
