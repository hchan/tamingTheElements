---
status: done
priority: medium
added: 2026-12-24
---

# Follow-up docs: dark-flags verdicts, stale Ember text, four follow-up ideas (followups-docs-1224)

Set the LAVAX_CLASH_IMMUNE_ENABLED and APOCALYPSE_HOLD_ENABLED verdict cells in docs/design/dark-flags.md, fix the stale "Ember 2000" text in docs/FUN-DESIGN.md and docs/design/archon-magic.md (current value: Ember cost 1000, lock 750, in src/core/data/arcade-magic.ts), and file four follow-up ideas.

## Outcome
Done 2026-12-24. Ember is now cost 1000, lock 750 (src/core/data/arcade-magic.ts; test src/core/sim/systems/arcade/magic-spells.test.ts). Docs pinned by tests/repo/dark-flags-ledger.test.ts and tests/repo/links.test.ts.
