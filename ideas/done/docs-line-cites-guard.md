---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Docs line-cite guard

Docs cited `file.ts:N` line numbers that drifted. `tests/repo/docs-line-cites.test.ts` now fails on any such cite in
docs/**/*.md outside code fences (docs/legacy excluded, it cites retired code). The cites in docs/design/archon-magic.md,
docs/design/delayed-hyper.md and docs/CC-ANIMATION-AUDIT.md were rewritten to file plus symbol.

Closed 2026-12-19: shipped in 3c4e2cbc5
