---
status: done
added: 2026-12-01
sim: no
size: S
---

# pool:check --next honours body blockers and exit-10 slugs

Problem: `pool:check --next` lists ideas as launchable when the blocker is written in the body ("Blocked until ...", e.g. bench-support-hud-feed, builders-never-pkill-gates) and not in the frontmatter. It also lists ideas already done on an unmerged branch (`--claim` then exits 10).
Proposed change: treat a body "Blocked" line as blocked-by, and filter slugs that would exit 10 out of --next.
Test: a fixture idea with a body blocker is not a candidate; a slug done on an unmerged branch is not listed.
