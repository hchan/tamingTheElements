---
status: in-progress
added: 2026-12-17
priority: low
---
# Builder briefs: log check:builder to a file

Piping `check:builder` through `tail` loses its exit code. Add the rule to the builder brief template and to docs/TESTING.md: redirect to `.scratch/*.log` and echo `rc=$?` into it.
Test: a repo test that the brief template contains the rule.
