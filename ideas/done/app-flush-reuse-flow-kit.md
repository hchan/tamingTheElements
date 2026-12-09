---
status: done
added: 2026-12-08
sim: no
size: S
---

# Reuse flow-kit flush in two app dom tests

`arcade-versus.dom.test.ts` and `replay-viewer.dom.test.ts` each declared a local `flush` (6 and 8 setTimeout(0) turns). Both now import `flush` (20 turns) from `./flow-kit`.
Acceptance: neither file declares `const flush`; test counts unchanged; three runs of both files without flakes.
