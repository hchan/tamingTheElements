---
status: done
added: 2026-11-28
---

# CSS reduced-motion test: selector level

Goal: tighten `tests/repo/css-reduced-motion.test.ts` from file level to selector level. Every selector with an `animation`/`transition`/`animation-name` outside a `prefers-reduced-motion: no-preference` block must be repeated in a `reduce` block (same file) that sets it to none, or be on the ALLOWLIST (`file :: selector` with a reason). The global `html[data-reduce-motion='true'] *` rule (main/01-base.css, pinned by the test; JS copies the OS preference into it) is the backstop, so the reduce blocks cover the no-JS window.

Files: `tests/repo/css-reduced-motion.test.ts`, `src/ui/styles/guide.css` (real gap: the `.preview-sun/sandstorm/gale i` weather previews were not named in the reduce block).

Acceptance: test green; re-adding an unguarded selector turns it red; css-size test, eslint, typecheck green.

Progress: built and merged to main as 07b389df8 (2026-11-28); selector-level test and guide.css preview selectors in place. Verified 2026-11-29.
