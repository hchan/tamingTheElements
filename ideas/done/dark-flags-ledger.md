---
status: done
added: 2026-12-11
sim: no
size: S
priority: medium
---

# Dark flags ledger

One plain-language table of every `*_ENABLED` / `*_ON` flag in src/core that is false, with its latest measured verdict and what is left. Docs plus a repo test only; no src/core edit.

Files: docs/design/dark-flags.md, tests/repo/dark-flags-ledger.test.ts.

Done 2026-12-11: [docs/design/dark-flags.md](../../docs/design/dark-flags.md) lists all 59 false flags (verdict GO / NO-GO / not measured, done note, what is left); tests/repo/dark-flags-ledger.test.ts fails if a false flag is missing or a listed flag is gone, flipped or duplicated. Docs and test only, no src/core change, no SIM bump. Parents: archon-terrain-rules, hot-dot-abilities, freeze-heal-remove, special-piece, summon.
