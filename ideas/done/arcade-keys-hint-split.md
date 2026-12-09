---
status: done
added: 2026-12-08
sim: no
size: S
---

# Split the battle keys hint out of arcade-versus.ts

Move `keysHint`, `KEYS_HINT_MS` and `KEYS_HINT_FALLBACK_MS` from `src/game/app/arcade-versus.ts` into `src/game/app/arcade-keys-hint.ts`. Only `arcade-versus.dom.test.ts` imports `keysHint` besides arcade-versus itself; it imports from the new module. Acceptance: arcade-versus.ts about 40 lines shorter, the four keysHint dom cases pass unchanged, typecheck, lint and depcruise clean.
