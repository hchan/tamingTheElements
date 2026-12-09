---
status: done
added: 2026-12-08
sim: no
size: S
---

# Inline the private defaultStore wrapper in platform settings

`record-setting.ts`, `tutorial-setting.ts` and `hero-lesson-done.ts` each keep a private `defaultStore()` that only returns
`safeLocalStorage()`. Remove it and call `safeLocalStorage()` in the default parameters.

Test: the three matching `.test.ts` files under `src/game/platform`.
Acceptance: `git grep -n "function defaultStore"` on those files prints nothing; behaviour unchanged.
