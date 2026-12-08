---
status: done
added: 2026-12-01
sim: no
size: S
---

# Repo test: documented exit codes match the script constants

Add a repo test asserting that every exit constant exported by a `tools/ci` script that documents exit codes (start with nightly-diagnose 20/21/22) is named in the docs and rules that list that script's exit codes (for example `.claude/rules/coordinator-loop.md`, docs/OPTIMISTIC-CI.md).

Order: builder `diagnose-exit-22-rule-text` (running 2026-12-01) adds the 22 text; this idea generalises it, so build it after that merges.
