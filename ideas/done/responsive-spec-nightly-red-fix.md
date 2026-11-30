---
status: done
size: S
added: 2026-11-30
---

# Fix the responsive.spec.ts nightly reds

The night at c4cabb0 had 8 failures in tests/e2e/responsive.spec.ts (recorded in tools/ci/known-red.json). Run the spec through the e2e router (PC) on current main, read the failing assertions, fix the spec or the UI cause (desktop viewports only; no phone work), and re-run the same spec for a green result; update known-red.json if fixed. Verified-on-main rule: re-run after merge.

## Result (2026-11-30)

Reran on main bee95741e through the router: PC short lane, 18 passed, 0 failed (6m36s, load1 avg 18, max 20.5). No assertion failed, so no spec or UI change was needed: the nightly red was load-dependent (the 30 s `expectCanvasFits` retry from 0492679 absorbs it; the slowest case took 52 s under load). known-red.json keeps its open entry, with a note added, so the nightly decides on closing it.
e2e ran on: PC (job 20261130-041809-short-38e692, short lane) -> exit 0
