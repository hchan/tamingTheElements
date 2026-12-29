---
status: done
added: 2026-12-29
priority: low
---
# Untested module: cc-dr-window

## Outcome

No new test: the module is one constant, and tests/repo/cc-dr-tracker-drift.test.ts already pins it to the sim through the cc-dr-tracker re-export. A second test of the number would be a tautology. Its comment says src/ui Help copy imports it, but no src/ui file does today.
