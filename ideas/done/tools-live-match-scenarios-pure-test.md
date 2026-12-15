---
status: done
added: 2026-12-15
priority: low
---

# Pin live-match SCENARIOS against the usage text

Checked: tests/repo/live-match.test.ts line 19 already asserts every SCENARIOS name appears in HELP (`--<name>`). No new test added; duplicates in the list are caught by the `as const` tuple being the single source for the flag set.
