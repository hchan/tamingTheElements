---
status: done
priority: low
added: 2026-12-08
---

# Jump chip disabled fallback asserts focus

`src/ui/nav-focus.dom.test.ts` 'falls back to the first target when all are disabled' only asserts `not.toThrow()`; it never checks the
fallback focus. Spy on the first target's focus and assert it is called once and the second's is not. 'does nothing with no targets'
asserts `document.activeElement` is unchanged. `src/ui/dom.ts` stays unchanged.
