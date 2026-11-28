---
status: done
added: 2026-11-27
---

# Menu version stamp in production (from QA r109 #8)

Source: `ideas/done/qa-r109-findings.md` item 8. The main menu footer always shows `v<version> (<sha>)` (`src/ui/screens/main-menu.ts`, `src/ui/version.ts`, styled by `.versionStamp` in `src/ui/styles/main/02-menu-controls.css`). It is not hidden in production builds.

Decision needed: keep it on the live GitHub Pages build (it helps bug reports) or hide it outside dev and test builds. If hidden, the About screen should keep showing it. Small change with a unit test in `src/ui/version.test.ts`.

Shipped: menu footer stamp now shows only in dev/test builds (`showMenuVersionStamp`); About still shows it; pages e2e expects it absent.
