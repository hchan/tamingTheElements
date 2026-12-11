---
status: done
added: 2026-12-08
sim: no
size: S
---

# safeLocalStorage: migrate the remaining exact copies

Brief: `safeLocalStorage()` (src/game/platform/storage/local-save-store.ts) was adopted by 7 callers. Migrate the remaining plain `try { return localStorage } catch { return undefined }` getters in tester/session, key-bindings and settings (not first-run-hint, touch-layout, pad-bindings). Max 3 files, behaviour identical, existing tests stay green.

## Findings (audit, no code change)

None of the three named files has an exact-copy getter:
- src/ui/screens/key-bindings.ts `readLocal` and src/ui/screens/settings.ts `loadSave`: the localStorage read sits inside a larger try that also covers `loadSave`/`readSave`; there is no standalone getter to replace (the shape the helper idea already excluded).
- src/game/platform/tester/session.ts: bare `globalThis.localStorage` in lazy closures and `activeSaveStorage`, no try; swapping in the helper would change throw behaviour.
- Closest remaining copy: `battleSpeed` in src/game/loop/fixed-step-driver.ts (try/catch on `window.localStorage`). Not migrated: it reads `window`, not `globalThis`, and fixed-step-battle-speed.test.ts stubs only `window`, so a swap changes behaviour. Could migrate together with that test's stub.

Nothing else qualifies; the helper migration is complete for exact copies.
