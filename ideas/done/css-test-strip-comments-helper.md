---
status: done
sim: no
size: S
added: 2026-12-08
---

# Share one stripCssComments helper across tests/repo css tests

About 14 css tests inline `.replace(/\/\*[\s\S]*?\*\//g, '')`. Add `stripCssComments` and `readCssNoComments` to tests/repo/css-source.ts and switch them. no-banned-words, entry-static-imports-no-sim, css-selectors and css-reduced-motion stay (different semantics).
