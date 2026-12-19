---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Claims check: BALANCE-24-REPORT, legacy TODO and home

Checked paths, flags, slugs, links and the SIM_VERSION against the repo. One drift fixed: `docs/legacy/TODO-legacy.md`
said the chapter 2 notice is "Capture unlocked!" (the game and PARITY row V25 say "Snag unlocked!"). The report's
`SIM_VERSION` 122 is a dated measurement snapshot (current is newer), pinned as not-newer-than-current.
Pinned by `tests/repo/misc-doc-claims.test.ts`.
