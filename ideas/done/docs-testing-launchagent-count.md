---
status: done
added: 2026-12-13
priority: low
---
# TESTING.md LaunchAgent count and list

docs/TESTING.md said "Two LaunchAgents" while `nightly-install.ts` installs many more. The "How it runs" paragraph now lists every label, and `tests/repo/testing-md-launchagents.test.ts` pins docs labels and installer labels in both directions.
