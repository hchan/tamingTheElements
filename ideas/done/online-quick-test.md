---
status: done
added: 2026-11-30
---
# online-quick tests (false positive)

`online-quick.ts` and `online-quick-mount.ts` are not untested; the `pool:check --next` untested list matches only direct imports.

- `online-quick.ts`: imported by `online-quick-kit.ts` (`quickMatchScreen`), which `online-quick-screen`, `-lobby`, `-live-lobby`, `-relay` and `-rematch` dom tests use; also mocked in `online-route.dom.test.ts` and `main.dom.test.ts`.
- `online-quick-mount.ts`: called from `QuickMatchScreen.mount` (online-quick.ts:456), so every mounting dom test runs it (tab wrap, chat dock, display name, lobby list in `online-quick-lobby.dom.test.ts`).

No test added.
