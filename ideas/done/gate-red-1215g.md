---
status: done
priority: high
added: 2026-12-15
---

# gate-red-1215g: lint red in board-route-screens dom test

PC gate job raw-20261215-172520-unit-c68bc8 failed only on lint:
`src/game/app/board-route-screens.dom.test.ts` 76:28 `no-confusing-void-expression`
(from merged branch dom-sleeps-board-open-route). Fixed with braces; full `eslint .` is clean.
Process gap: merge:queue runs typecheck only, so wp-implementer.md step 6 now requires eslint
on changed files and its exit status in the report before queueing.
