---
status: done
added: 2026-11-30
---

# docs orphan guard test

Every `docs/*.md` file must be linked by basename from README.md, docs/REPO-MAP.md, another docs/*.md or CHANGELOG.md, so no doc is unreachable. New test `tests/repo/docs-orphans.test.ts`; the four orphans (ART-REFERENCES, BALANCE-24-REPORT, CC-ANIMATION-AUDIT, ROUND-PACING) get a "More docs" line in README.md.
