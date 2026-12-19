---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Pin weak assertions in ui screens tests (batch c)

Pinned two `toBeGreaterThan(0)` checks, each proven by a production mutation that fails a test in the same file:
- `src/ui/screens/signature-traps.test.ts`: enabled heroes with all flags is exactly 9 (mutation: dropped the `lava` push in `enabledSignatureHeroes`).
- `src/ui/screens/race.dom.test.ts`: Snag heroes are exactly curomo, echo, treenoc, wispera (mutation: removed `echo` from `ARCADE_SNAG_SLOT`).

Skipped: `results.dom.test.ts` (length of OPPONENT_QUOTES content, changed by content batches), `settings-tester.dom.test.ts`
(garrison length 14 follows the roster), `win-quotes.test.ts` and `win-quotes-locale.test.ts` (quote counts and locale text change with
content/locale batches), `wiki.dom.test.ts` (only `toBeDefined` on a lookup with a message; entries change), `screens-a11y-names.dom.test.ts`
`unnamed()` (per-screen button counts move with any UI change).

Still-weak files:
- src/ui/screens/results.dom.test.ts
- src/ui/screens/settings-tester.dom.test.ts
- src/ui/screens/win-quotes.test.ts
- src/ui/screens/win-quotes-locale.test.ts
- src/ui/screens/wiki.dom.test.ts
- src/ui/screens/screens-a11y-names.dom.test.ts
