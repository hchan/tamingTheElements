---
status: done
added: 2026-12-08
priority: low
sim: no
size: S
---

# flow win quote class const

Goal: src/game/app/flow.ts uses the literal 'winQuote'; import WIN_QUOTE_CLASS from '@ui/screens/results' and use it. Acceptance: `git grep -n "'winQuote'" src` returns only results.ts.
