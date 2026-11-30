---
status: done
added: 2026-11-28
---

# a11y spec "menus with a chapter-3 save" red in nightly

tests/e2e/a11y.spec.ts:35 failed in the nightly (main 8057dd3) and on a router re-run. Find cause, smallest fix.

Cause: commit dd2ee08fb (About: label new-tab link) set aria-label "Project page on GitHub (opens in a new tab)", which does not contain the visible link text (the URL): axe label-content-name-mismatch.

What shipped: aria-label is now "<url> (opens in a new tab)" in src/ui/screens/about.ts. Before: 3/3 red (twice, PC). After: 3/3 green (PC job 20261128-211534-short-44b2d2). No visual change.
