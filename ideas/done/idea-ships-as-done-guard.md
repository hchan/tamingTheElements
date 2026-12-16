---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Treat slugs shipped on main as done in pool:check

`mergedUnmoved` (the `--next` merged-but-unmoved check) only accepted `Merge` subjects ending `(<slug>)`, so a plain commit `... (<slug>)` on main left a finished idea in brainstorm and launchable. It now accepts any non-filing subject ending `(<slug>)` (File / Add idea / Close / Idea prefixes still excluded; an open Progress slice still wins).

Finding: the two scout examples (64e02cbaa ff-flag-parse-helper, f0a35b247 three-helpers-direct-tests) have NO `(<slug>)` in their subject, so no subject-based guard can catch them; a builder follow-up idea filed in a work commit looks identical. Not guarded here.
