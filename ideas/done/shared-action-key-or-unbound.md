---
status: done
added: 2026-12-08
sim: no
size: S
---

# Shared actionKeyOrUnbound helper

`const key = (b, a) => actionKeyLabel(b, a) ?? 'unbound'` is duplicated in `src/game/app/first-run-hint.ts` and `src/game/app/tour-controls.ts`. Export `actionKeyOrUnbound` from `src/game/platform/input/bindings.ts` and use it in both. Leave `src/ui/screens/ability-lessons.ts` alone.

Acceptance: `grep -rn "actionKeyLabel(b, a) ?? 'unbound'" src` has exactly one hit.
