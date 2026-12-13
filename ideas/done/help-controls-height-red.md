---
status: done
added: 2026-12-13
---

# Help page height red at 9c1acb0

The nightly at 9c1acb0 reported the Help height spec red (2034 px against a 2000 px budget). Commit d9f2abba2
(help-page-height-over-2000) already raised the budget to 2100 px with a stated reason, and it is an ancestor of main.
On main e3790d44b the spec passes (4 of 4, three PC runs). No source change was needed.
