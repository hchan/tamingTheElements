---
status: done
added: 2026-12-10
sim: no
size: S
priority: medium
---
# Merge the two idea repeat-guard tests
Two builders shipped the guard half of ideas-union-repeats-edited-lines, so two tests did the same check. Kept tests/repo/ideas-no-repeated-lines.test.ts (run by name from tools/ci/gate-docs-only.ts), moved the code-fence skip into it with a case, and removed the duplicate idea-files-no-repeats test. The parent idea marks the guard slice DONE and the mergeIdeaSides fix OPEN.
