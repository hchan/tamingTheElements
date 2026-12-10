---
status: done
added: 2026-12-08
sim: no
size: S
---

# Forbidden-words kit to src/ui

Four src/ui tests declare their own banned-words regex because src/ui may not import src/game/app (ui-layering).
Move the kit `src/game/app/forbidden-words-testkit.ts` (imports nothing) to `src/ui/forbidden-words-testkit.ts`, repoint the
game/app imports to `@ui/forbidden-words-testkit`, and use the matching export in the four ui tests.
Acceptance: `git grep -n "const BANNED = /" src/ui` is empty; one word list; touched tests, eslint and depcruise pass.
