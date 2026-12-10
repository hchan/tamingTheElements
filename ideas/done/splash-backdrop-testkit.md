---
status: done
sim: no
size: S
added: 2026-12-08
---

# Splash backdrop testkit

The select, match-end, help and tour-select happy-dom tests each copy the `handleDisabledFileLoadingAsSuccess` cast, a microtask flush loop and the
`vi.stubGlobal('fetch', ...)` index stub. Move them to `src/ui/screens/splash-backdrop-testkit.ts` (`allowDisabledFileLoads`, `flushMicrotasks`,
`stubIndexFetch`), keeping each file's current turn count. The kit imports only vitest.
