---
status: done
added: 2026-12-08
sim: no
size: S
---

# srOnly class guard

Ten-plus sites in src/ui and src/game/a11y use the class string `srOnly`; the rule is in src/ui/styles/main/01-base.css. Add
`tests/repo/sr-only-class.test.ts`: the CSS rule is visually-hidden, no other spelling ('sr-only', 'sr_only') appears in non-test
src/ui and src/game .ts files, and at least one use exists so the scan cannot pass vacuously.
