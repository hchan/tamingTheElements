---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Audit doc links and paths (2026-12-16)

Script `.scratch/doc-link-and-path-audit-1216/audit.mjs` checked relative markdown links and backticked paths (ts, md, json, sh, yml)
in docs/**/*.md, README.md and ideas/done/*.md touched in the last 3 days against `git ls-files`.

- Broken markdown links: 0.
- Fixed (4, moved files with one unambiguous new path): cutin-facing-all-heroes-audit-gaps, hero-facing-nykra-zephra-umbrel-1215,
  scout-followups-2026-12-13, mvc-training-mode-assists (ideas/done).
- Left (49 hits): runtime outputs (`out/`, `tte-gate/`, `test-results/`, `.scratch/`), `docs/WEBRTC-PLAN.md` (retired, kept as history),
  `docs/design/archon-magic.md` (planned files), and historical ideas/done mentions of deleted or renamed files (e2e-conn-front.ts,
  signature-view-flags, red-online-result-* rows, scratch scripts).
