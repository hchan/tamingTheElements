---
status: brainstorm
size: S
added: 2026-11-30
---

# Fix the responsive.spec.ts nightly reds

The night at c4cabb0 had 8 failures in tests/e2e/responsive.spec.ts (recorded in tools/ci/known-red.json). Run the spec through the e2e router (PC) on current main, read the failing assertions, fix the spec or the UI cause (desktop viewports only; no phone work), and re-run the same spec for a green result; update known-red.json if fixed. Verified-on-main rule: re-run after merge.
