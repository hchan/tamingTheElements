---
status: done
added: 2026-12-31
class: chore
priority: high
---

# Release handover: default check, licence notices, stale docs

The build shipped no third-party licence text, there was no short maintainer check, and some docs were stale.

## Outcome

`pnpm check` runs `ci:local --fast`. The build writes `third-party-licenses.md` into `dist/`. Corrected claims are pinned in
`tests/repo/root-docs-claims.test.ts` and the setting in `tests/repo/third-party-licenses.test.ts`.
