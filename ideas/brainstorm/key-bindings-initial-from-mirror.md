---
status: idea
added: 2026-12-13
priority: medium
---

# Key Bindings screen starts from the localStorage mirror and can wipe custom keys

`src/ui/screens/key-bindings.ts:269` sets up the screen with `bindingsFromSave(readLocal())`. `readLocal()` (lines 56-62) reads
`window.localStorage` directly (the mirror, and it skips the tester slot). With a stale, corrupt or empty mirror and a good IndexedDB
save, the screen shows default keys. The first rebind or preset then runs `persist(store, s.bindings)` (lines 67-75), which loads the
IndexedDB save and replaces its `keyBindings` with defaults plus that one change, wiping the player's other custom keys.

Fix: start from the bindings in use (`getBindings()`, set by `main.ts:65` at startup) or from `store.load()` when a store is given; keep
`readLocal()` only for the storeless write path.

Test (fails today): `setBindings(...)` with a non-default `capture`; mount `keyBindingsScreen(memStore)` holding the same customised save
with empty localStorage; expect the Snag row to show the custom key; second test: rebind another action and expect the saved
`keyBindings.capture` is still custom.

Blocked until the `hotkey-rebind` worktree stops touching `key-bindings.ts` (one agent per file). Size: small.
