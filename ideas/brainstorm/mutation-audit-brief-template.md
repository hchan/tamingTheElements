---
status: idea
added: 2026-12-17
priority: low
---

# mutation-audit-brief-template

Goal: `pool:launch --template mutation-audit --dir <path>` plus a script listing in-scope files by assertion density (expects per source line).

Why: mutation audits are the productive test work and the brief is rewritten by hand each time.

Acceptance: the template prints a ready brief for a directory; the script ranks files by expects per source line; a test pins the ranking.
