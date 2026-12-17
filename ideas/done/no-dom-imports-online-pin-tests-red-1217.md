---
status: done
added: 2026-12-17
priority: high
sim: no
size: S
---

# no-dom-imports-in-tests red: online protocol pin tests

`tests/repo/no-dom-imports-in-tests.test.ts` failed on main because `online-protocol-lobby-doc.test.ts` and `online-protocol-type-table.test.ts` import `src/game/net/ws/lobby-protocol`, `src/game/net/ws/rematch-protocol` and `src/game/app/online-rematch`, which were not on its SAFE list. A DOM-free alternative path does not exist (the constants live in those files), and reading them as text would weaken the pins, so the three modules were checked DOM-free (no DOM globals; imports only net/relay, relay-errors, rematch-protocol) and added to SAFE with a comment. Both pin tests are unchanged.

Result (2026-12-17): fixed on main by 8f8b33132, pinned by tests/repo/no-dom-imports-in-tests.test.ts
