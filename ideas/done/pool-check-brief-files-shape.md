---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# pool-check: readBriefFiles shape check

`readBriefFiles` pushes any parsed JSON; null, {} or a non-array `files` crashes `overlapHolders` (exit path of `pool:check --claim`). Keep only records with string slug, string[] files, finite since.
