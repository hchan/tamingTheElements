---
status: done
added: 2026-11-30
sim: no
size: S
---

# online-ladder.test.ts lint red

`eslint src/game/app/online-ladder.test.ts` reports 17:39 `@typescript-eslint/no-unnecessary-type-assertion` (introduced by 7c1ff0bc8). Remove the assertion without weakening the rule; keep the test meaning.
