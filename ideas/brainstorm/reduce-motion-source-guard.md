---
status: brainstorm
added: 2026-11-29
---

# Guard test: no raw prefers-reduced-motion reads outside the prefs module

sim: no | size: small | blocked-by: none

After the saved Reduce motion fixes (ko-collapse, ko-still, help, ko-fallback, victory-still, tour) add a `tests/repo/` test that scans `src/**/*.ts` and fails on any `prefers-reduced-motion` string outside the prefs module, with a short explicit allowlist (the prefs module itself and any site that deliberately combines the OS query with the saved setting). Fails without it: a new call site reading only the OS query. Files: new test only, plus the allowlist inside it.
