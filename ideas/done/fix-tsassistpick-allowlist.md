---
status: done
added: 2026-12-15
priority: high
---
# fix-tsassistpick-allowlist

Red main (tests/repo/ui-class-css-rule): mvc-assist-var-team-picker added the `tsAssistPick` class with no CSS rule; the builder ran only dom tests. Allowlisted with a reason (the repo's rule for JS-hook classes).
Process gap: a builder that adds a class in src/ui/screens must run the whole tests/repo project; two reds in one hour came from builders that ran only their own tests. Builder briefs now say so.
