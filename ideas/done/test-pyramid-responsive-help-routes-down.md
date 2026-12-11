---
status: done
priority: low
added: 2026-12-08
---

# Help route list out of the responsive e2e

Moved the hard-coded seven help-link routes (keyBindings ... about) from `tests/e2e/responsive.spec.ts` into `src/ui/screens/help.dom.test.ts` as a literal list. The e2e keeps the 44px height, in-viewport and link-count checks. Shown red by swapping two `HELP_LINKS` entries in `help.ts`, then reverted.
