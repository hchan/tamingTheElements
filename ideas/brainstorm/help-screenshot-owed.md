---
status: idea
added: 2026-11-30
---

# Help screen real-game screenshot owed

Owed per CLAUDE.md "Visual work". Existing spec `tests/e2e/help-shot.spec.ts` attaches a 1280x720 screenshot; run it and review.

## Findings

(pending)

Run 2026-11-30: `pnpm e2e -- tests/e2e/help-shot.spec.ts` -> `e2e ran on: PC (job 20261130-105743-short-3e2e8b, short lane) -> exit 95` (job end rc=95 after 2400s, PC load 26, no Playwright JSON report). No screenshot produced; legibility, clipping and banned-word review still owed. Not worked around (no Mac fallback). Retry when the PC is quieter; the spec needs no change.
