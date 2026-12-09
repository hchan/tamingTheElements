---
status: done
added: 2026-12-08
sim: no
size: S
---

# arcade-versus-results-split

Move ResultsViewOptions and arcadeResultsView (lines 349-416) of src/ui/screens/arcade-versus.ts into arcade-versus-results.ts; re-export both so the 4 importers do not change.

Files: src/ui/screens/arcade-versus.ts, src/ui/screens/arcade-versus-results.ts
Test: arcade-versus-*.dom.test.ts, tests/repo/file-size.test.ts
Acceptance: arcade-versus.ts under 360 lines; same behaviour; typecheck, lint, tests green
