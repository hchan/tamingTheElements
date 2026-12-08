---
status: done
added: 2026-11-29
---

# responsive.spec expects 6 help links, HELP_LINKS has 7

tests/e2e/responsive.spec.ts expected 6 `.helpLinks a` after Training was added to HELP_LINKS (src/ui/screens/help.ts).

Done 2026-11-29: the spec now asserts the 7 data-route values by name (a new chip fails with a readable diff) and that the link count equals them; the per-link height and in-viewport checks are unchanged. There was no one-row assertion to keep.
