---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Signature traps doc: pin the status line to the *_ENABLED flags

docs/design/signature-traps.md line 3 drifted once (ideas/done/signature-traps-doc-live-flags.md, fixed without a test). `tests/repo/signature-traps-doc-flags.test.ts` reads the doc and `src/core/data/arcade-traps.ts` as text and pins "six of twelve are live" and the six named traps to their flags.

acceptance: the test is green; editing the status line (count or a name) turns it red.
