---
status: done
added: 2026-12-08
sim: no
size: S
---

# Inline the private safeStorage wrapper in settings screens

`src/ui/screens/settings-online.ts` and `src/ui/screens/settings-speed.ts` each keep a private `safeStorage()` whose body is only
`return safeLocalStorage();`. Remove both and call `safeLocalStorage()` directly in the default parameters of `onlineGuestControls`
and `gameSpeedControls`.

Test: `corepack pnpm exec vitest run --project dom src/ui/screens`.
Acceptance: `git grep -n "function safeStorage" src/ui` prints nothing; behaviour unchanged; typecheck and lint clean.
